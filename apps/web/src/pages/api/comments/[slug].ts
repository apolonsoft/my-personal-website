import type { APIRoute } from "astro";
import { apiFetch, authHeaders, proxyJsonResponse } from "../../../lib/api";
import { PRIVATE_NO_STORE_CACHE_CONTROL, purgePublicCache } from "../../../lib/cache";
import { getSessionToken } from "../../../lib/session";
import { verifyTurnstileToken } from "../../../lib/turnstile";
import { getOrCreateVisitorId } from "../../../lib/visitor";

export const prerender = false;

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function jsonError(status: number, detail: string): Response {
	return new Response(JSON.stringify({ detail }), {
		status,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": PRIVATE_NO_STORE_CACHE_CONTROL,
		},
	});
}

function validateSlug(slug: string | undefined): string | null {
	return slug && SLUG_RE.test(slug) ? slug : null;
}

export const GET: APIRoute = async ({ params, request, locals, cookies }) => {
	const slug = validateSlug(params.slug);
	if (!slug) {
		return jsonError(400, "Invalid slug.");
	}

	const { id } = getOrCreateVisitorId(cookies);
	const headers = new Headers({ "X-Visitor-Id": id });
	const token = getSessionToken(cookies);
	if (token) {
		headers.set("Authorization", authHeaders(token).Authorization);
	}

	const url = new URL(request.url);
	const query = new URLSearchParams();
	const limit = url.searchParams.get("limit");
	const offset = url.searchParams.get("offset");
	if (limit !== null) query.set("limit", limit);
	if (offset !== null) query.set("offset", offset);
	const qs = query.toString();

	try {
		const upstream = await apiFetch(
			locals,
			`/api/posts/${encodeURIComponent(slug)}/comments${qs ? `?${qs}` : ""}`,
			{ method: "GET", headers },
		);
		const response = await proxyJsonResponse(upstream);
		response.headers.set("Cache-Control", PRIVATE_NO_STORE_CACHE_CONTROL);
		return response;
	} catch {
		return jsonError(502, "Comments service unavailable.");
	}
};

export const POST: APIRoute = async ({
	params,
	request,
	locals,
	cookies,
	clientAddress,
}) => {
	const slug = validateSlug(params.slug);
	if (!slug) {
		return jsonError(400, "Invalid slug.");
	}

	let body: Record<string, unknown>;
	try {
		const parsed = await request.json();
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
			return jsonError(400, "Invalid request body.");
		}
		body = parsed as Record<string, unknown>;
	} catch {
		return jsonError(400, "Invalid JSON body.");
	}

	if (body.as_admin === true) {
		const token = getSessionToken(cookies);
		if (!token) {
			return jsonError(401, "Unauthorized");
		}
		try {
			const upstream = await apiFetch(
				locals,
				`/api/posts/${encodeURIComponent(slug)}/comments`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						"X-Comment-As": "admin",
						...authHeaders(token),
					},
					body: JSON.stringify({
						body: typeof body.body === "string" ? body.body : "",
					}),
				},
			);
			if (upstream.status === 201) {
				purgePublicCache(locals, request.url, [slug]);
			}
			const response = await proxyJsonResponse(upstream);
			response.headers.set("Cache-Control", PRIVATE_NO_STORE_CACHE_CONTROL);
			return response;
		} catch {
			return jsonError(502, "Comments service unavailable.");
		}
	}

	const { id, isNew } = getOrCreateVisitorId(cookies);
	if (isNew) {
		return jsonError(400, "Cookies are required to comment.");
	}

	if (typeof body.website === "string" && body.website.trim().length > 0) {
		return jsonError(400, "Invalid comment submission.");
	}

	const remoteIp =
		request.headers.get("CF-Connecting-IP") ||
		request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
		clientAddress ||
		"";
	const turnstileOk = await verifyTurnstileToken({
		token: body["cf-turnstile-response"],
		remoteIp,
		expectedAction: "comment",
		locals,
	});
	if (!turnstileOk) {
		return jsonError(403, "Verification failed. Please complete the challenge and try again.");
	}

	try {
		const upstream = await apiFetch(
			locals,
			`/api/posts/${encodeURIComponent(slug)}/comments`,
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"X-Visitor-Id": id,
				},
				body: JSON.stringify({
					author_name: typeof body.author_name === "string" ? body.author_name : "",
					body: typeof body.body === "string" ? body.body : "",
					website: typeof body.website === "string" ? body.website : "",
				}),
			},
		);
		const response = await proxyJsonResponse(upstream);
		response.headers.set("Cache-Control", PRIVATE_NO_STORE_CACHE_CONTROL);
		return response;
	} catch {
		return jsonError(502, "Comments service unavailable.");
	}
};
