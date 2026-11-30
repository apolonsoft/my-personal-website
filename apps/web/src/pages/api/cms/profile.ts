import type { APIRoute } from "astro";
import { purgePublicCache } from "../../../lib/cache";
import { proxyAuthenticatedRequest } from "../../../lib/session";

export const prerender = false;

export const GET: APIRoute = async ({ locals, cookies }) => {
	return proxyAuthenticatedRequest(locals, cookies, "/api/profile/me");
};

export const PATCH: APIRoute = async ({ request, locals, cookies }) => {
	const response = await proxyAuthenticatedRequest(locals, cookies, "/api/profile/me", {
		method: "PATCH",
		headers: { "Content-Type": "application/json" },
		body: await request.text(),
	});
	if (response.ok) {
		purgePublicCache(locals, request.url);
	}
	return response;
};
