import type { APIRoute } from "astro";
import { proxyAuthenticatedRequest } from "../../../lib/session";

export const prerender = false;

export const GET: APIRoute = async ({ locals, cookies }) => {
	return proxyAuthenticatedRequest(locals, cookies, "/api/profile/me");
};

export const PATCH: APIRoute = async ({ request, locals, cookies }) => {
	return proxyAuthenticatedRequest(locals, cookies, "/api/profile/me", {
		method: "PATCH",
		headers: { "Content-Type": "application/json" },
		body: await request.text(),
	});
};
