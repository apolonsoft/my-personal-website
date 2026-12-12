import type { APIRoute, AstroCookies } from "astro";
import { apiFetch, proxyJsonResponse } from "../../../../lib/api";
import { PRIVATE_NO_STORE_CACHE_CONTROL, purgePublicCache } from "../../../../lib/cache";
import { getOrCreateVisitorId } from "../../../../lib/visitor";

export const prerender = false;

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ID_RE = /^[1-9]\d*$/;

function jsonError(status: number, detail: string): Response {
	return new Response(JSON.stringify({ detail }), {
		status,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": PRIVATE_NO_STORE_CACHE_CONTROL,
		},
	});
}

async function forwardCommentMutation(
	locals: App.Locals,
	cookies: AstroCookies,
	request: Request,
	slugParam: string | undefined,
	idParam: string | undefined,
	method: "PATCH" | "DELETE",
): Promise<Response> {
	const slug = slugParam && SLUG_RE.test(slugParam) ? slugParam : null;
	const commentId = idParam && ID_RE.test(idParam) ? idParam : null;
	if (!slug || !commentId) {
		return jsonError(400, "Invalid comment reference.");
	}

	const { id: visitorId, isNew } = getOrCreateVisitorId(cookies);
	if (isNew) {
		return jsonError(400, "Cookies are required to manage your comment.");
	}

	const headers = new Headers({ "X-Visitor-Id": visitorId });
	const init: RequestInit = { method, headers };
	if (method === "PATCH") {
		headers.set("Content-Type", "application/json");
		init.body = await request.text();
	}

	try {
		const upstream = await apiFetch(
			locals,
			`/api/posts/${encodeURIComponent(slug)}/comments/${commentId}`,
			init,
		);
		if (upstream.status === 200 || upstream.status === 204) {
			purgePublicCache(locals, request.url, [slug]);
		}
		const response = await proxyJsonResponse(upstream);
		response.headers.set("Cache-Control", PRIVATE_NO_STORE_CACHE_CONTROL);
		return response;
	} catch {
		return jsonError(502, "Comments service unavailable.");
	}
}

export const PATCH: APIRoute = async ({ params, request, locals, cookies }) =>
	forwardCommentMutation(locals, cookies, request, params.slug, params.id, "PATCH");

export const DELETE: APIRoute = async ({ params, request, locals, cookies }) =>
	forwardCommentMutation(locals, cookies, request, params.slug, params.id, "DELETE");
