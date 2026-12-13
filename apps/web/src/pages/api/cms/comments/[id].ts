import type { APIRoute } from "astro";
import { PRIVATE_NO_STORE_CACHE_CONTROL, purgePublicCache } from "../../../../lib/cache";
import { proxyAuthenticatedRequest } from "../../../../lib/session";

export const prerender = false;

const ID_RE = /^[1-9]\d*$/;
const ALLOWED_ACTIONS = new Set(["approve", "archive", "restore"]);

function jsonError(status: number, detail: string): Response {
	return new Response(JSON.stringify({ detail }), {
		status,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": PRIVATE_NO_STORE_CACHE_CONTROL,
		},
	});
}

export const POST: APIRoute = async ({ params, request, locals, cookies }) => {
	const id = params.id && ID_RE.test(params.id) ? params.id : null;
	if (!id) {
		return jsonError(400, "Invalid comment id.");
	}

	const url = new URL(request.url);
	const action = url.searchParams.get("action") ?? "approve";
	if (!ALLOWED_ACTIONS.has(action)) {
		return jsonError(400, "Invalid comment action.");
	}

	try {
		const response = await proxyAuthenticatedRequest(
			locals,
			cookies,
			`/api/comments/${id}/${action}`,
			{ method: "POST" },
		);
		if (response.ok) {
			let postSlug = url.searchParams.get("post_slug");
			try {
				const data = (await response.clone().json()) as { post_slug?: string };
				if (data.post_slug) {
					postSlug = data.post_slug;
				}
			} catch {
				// Ignore JSON parse error; fall back to query param.
			}
			purgePublicCache(locals, request.url, [postSlug]);
		}
		response.headers.set("Cache-Control", PRIVATE_NO_STORE_CACHE_CONTROL);
		return response;
	} catch {
		return jsonError(502, "Comments service unavailable.");
	}
};

export const DELETE: APIRoute = async ({ params, request, locals, cookies }) => {
	const id = params.id && ID_RE.test(params.id) ? params.id : null;
	if (!id) {
		return jsonError(400, "Invalid comment id.");
	}

	const url = new URL(request.url);
	const permanent = url.searchParams.get("permanent") === "true";

	try {
		const response = await proxyAuthenticatedRequest(
			locals,
			cookies,
			permanent ? `/api/comments/${id}/permanent` : `/api/comments/${id}`,
			{ method: "DELETE" },
		);
		if (response.ok) {
			purgePublicCache(locals, request.url, [url.searchParams.get("post_slug")]);
		}
		response.headers.set("Cache-Control", PRIVATE_NO_STORE_CACHE_CONTROL);
		return response;
	} catch {
		return jsonError(502, "Comments service unavailable.");
	}
};
