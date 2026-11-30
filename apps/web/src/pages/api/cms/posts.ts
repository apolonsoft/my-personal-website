import type { APIRoute } from "astro";
import { purgePublicCache } from "../../../lib/cache";
import { proxyAuthenticatedRequest } from "../../../lib/session";

export const prerender = false;

export const GET: APIRoute = async ({ locals, cookies }) => {
	return proxyAuthenticatedRequest(
		locals,
		cookies,
		"/api/posts?include_drafts=true&limit=100",
	);
};

export const POST: APIRoute = async ({ request, locals, cookies }) => {
	const bodyText = await request.text();
	const response = await proxyAuthenticatedRequest(locals, cookies, "/api/posts", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: bodyText,
	});
	if (response.ok) {
		let createdSlug: string | undefined;
		try {
			createdSlug = (JSON.parse(bodyText) as { slug?: string }).slug;
		} catch {
			createdSlug = undefined;
		}
		purgePublicCache(locals, request.url, [createdSlug]);
	}
	return response;
};
