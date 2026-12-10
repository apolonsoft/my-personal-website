import type { APIRoute } from "astro";
import { PRIVATE_NO_STORE_CACHE_CONTROL } from "../../../lib/cache";
import { renderPostMarkdown } from "../../../lib/render-post-markdown";
import { getAuthenticatedProfile } from "../../../lib/session";

export const prerender = false;

function jsonResponse(payload: unknown, status = 200): Response {
	return new Response(JSON.stringify(payload), {
		status,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": PRIVATE_NO_STORE_CACHE_CONTROL,
		},
	});
}

export const POST: APIRoute = async ({ request, locals, cookies }) => {
	const profile = await getAuthenticatedProfile(locals, cookies);
	if (!profile) {
		return jsonResponse({ detail: "Unauthorized" }, 401);
	}
	if (profile.role !== "admin") {
		return jsonResponse({ detail: "Forbidden" }, 403);
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return jsonResponse({ detail: "Malformed JSON" }, 400);
	}

	if (
		typeof body !== "object" ||
		body === null ||
		Array.isArray(body) ||
		typeof (body as { content?: unknown }).content !== "string"
	) {
		return jsonResponse({ detail: "Field 'content' must be a string" }, 400);
	}

	try {
		const rendered = renderPostMarkdown((body as { content: string }).content);
		return jsonResponse(rendered, 200);
	} catch {
		return jsonResponse({ detail: "Failed to render preview" }, 500);
	}
};
