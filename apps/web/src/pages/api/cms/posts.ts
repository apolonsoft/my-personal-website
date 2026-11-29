import type { APIRoute } from "astro";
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
	return proxyAuthenticatedRequest(locals, cookies, "/api/posts", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: await request.text(),
	});
};
