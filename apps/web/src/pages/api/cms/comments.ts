import type { APIRoute } from "astro";
import { PRIVATE_NO_STORE_CACHE_CONTROL } from "../../../lib/cache";
import { proxyAuthenticatedRequest } from "../../../lib/session";

export const prerender = false;

export const GET: APIRoute = async ({ request, locals, cookies }) => {
	const url = new URL(request.url);
	const params = new URLSearchParams();
	const status = url.searchParams.get("status");
	const limit = url.searchParams.get("limit");
	const offset = url.searchParams.get("offset");
	if (status !== null) params.set("status", status);
	if (limit !== null) params.set("limit", limit);
	if (offset !== null) params.set("offset", offset);
	const qs = params.toString();

	try {
		const response = await proxyAuthenticatedRequest(
			locals,
			cookies,
			`/api/comments${qs ? `?${qs}` : ""}`,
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
