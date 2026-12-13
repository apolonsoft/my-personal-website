import type { APIRoute } from "astro";
import type { ApiCommentBulkResult } from "../../../../lib/api";
import { PRIVATE_NO_STORE_CACHE_CONTROL, purgePublicCache } from "../../../../lib/cache";
import { proxyAuthenticatedRequest } from "../../../../lib/session";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals, cookies }) => {
	try {
		const response = await proxyAuthenticatedRequest(
			locals,
			cookies,
			"/api/comments/bulk",
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: await request.text(),
			},
		);
		if (response.ok) {
			try {
				const data = (await response.clone().json()) as Partial<ApiCommentBulkResult>;
				const slugs = Array.isArray(data.affected_posts)
					? data.affected_posts.map((post) => post.post_slug)
					: [];
				purgePublicCache(locals, request.url, slugs);
			} catch {
				purgePublicCache(locals, request.url);
			}
		}
		response.headers.set("Cache-Control", PRIVATE_NO_STORE_CACHE_CONTROL);
		return response;
	} catch {
		return new Response(JSON.stringify({ detail: "Comments service unavailable." }), {
			status: 502,
			headers: {
				"Content-Type": "application/json",
				"Cache-Control": PRIVATE_NO_STORE_CACHE_CONTROL,
			},
		});
	}
};
