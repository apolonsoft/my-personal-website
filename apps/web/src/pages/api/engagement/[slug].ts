import type { APIRoute, AstroCookies } from "astro";
import { apiFetch, proxyJsonResponse } from "../../../lib/api";
import { getSessionToken } from "../../../lib/session";
import { getOrCreateVisitorId } from "../../../lib/visitor";

export const prerender = false;

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PRIVATE_NO_STORE = "private, no-store";

function jsonError(status: number, detail: string): Response {
	return new Response(JSON.stringify({ detail }), {
		status,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": PRIVATE_NO_STORE,
		},
	});
}

function validateSlug(slug: string | undefined): string | null {
	return slug && SLUG_RE.test(slug) ? slug : null;
}

async function forwardEngagement(
	locals: App.Locals,
	cookies: AstroCookies,
	request: Request,
	slug: string,
	action: "view" | "vote",
	visitorId: string,
	init: RequestInit,
): Promise<Response> {
	const headers = new Headers(init.headers);
	headers.set("X-Visitor-Id", visitorId);
	headers.set("User-Agent", request.headers.get("user-agent") ?? "");
	const token = getSessionToken(cookies);
	if (token) {
		headers.set("Authorization", `Bearer ${token}`);
	}

	try {
		const upstream = await apiFetch(
			locals,
			`/api/posts/${encodeURIComponent(slug)}/engagement/${action}`,
			{ ...init, headers },
		);
		const response = await proxyJsonResponse(upstream);
		response.headers.set("Cache-Control", PRIVATE_NO_STORE);
		return response;
	} catch {
		return jsonError(502, "Engagement service unavailable.");
	}
}

export const POST: APIRoute = async ({ params, request, locals, cookies }) => {
	const slug = validateSlug(params.slug);
	if (!slug) {
		return jsonError(400, "Invalid slug.");
	}

	const { id } = getOrCreateVisitorId(cookies);
	return forwardEngagement(locals, cookies, request, slug, "view", id, {
		method: "POST",
	});
};

export const PUT: APIRoute = async ({ params, request, locals, cookies }) => {
	const slug = validateSlug(params.slug);
	if (!slug) {
		return jsonError(400, "Invalid slug.");
	}

	const { id, isNew } = getOrCreateVisitorId(cookies);
	if (isNew) {
		return jsonError(400, "Cookies are required to vote.");
	}

	return forwardEngagement(locals, cookies, request, slug, "vote", id, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: await request.text(),
	});
};
