import type { APIRoute } from "astro";
import { PRIVATE_NO_STORE_CACHE_CONTROL } from "../../../../lib/cache";
import { proxyAuthenticatedRequest } from "../../../../lib/session";

export const prerender = false;

export const DELETE: APIRoute = async ({ locals, cookies }) => {
	try {
		const response = await proxyAuthenticatedRequest(
			locals,
			cookies,
			"/api/comments/trash",
			{ method: "DELETE" },
		);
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
