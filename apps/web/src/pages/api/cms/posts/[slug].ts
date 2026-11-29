import type { APIRoute } from "astro";
import { proxyAuthenticatedRequest } from "../../../../lib/session";

export const prerender = false;

export const PATCH: APIRoute = async ({ params, request, locals, cookies }) => {
	const slug = params.slug;
	if (!slug) {
		return new Response(JSON.stringify({ detail: "Missing slug" }), {
			status: 400,
			headers: { "Content-Type": "application/json" },
		});
	}
	return proxyAuthenticatedRequest(
		locals,
		cookies,
		`/api/posts/${encodeURIComponent(slug)}`,
		{
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: await request.text(),
		},
	);
};

export const DELETE: APIRoute = async ({ params, locals, cookies }) => {
	const slug = params.slug;
	if (!slug) {
		return new Response(JSON.stringify({ detail: "Missing slug" }), {
			status: 400,
			headers: { "Content-Type": "application/json" },
		});
	}
	return proxyAuthenticatedRequest(
		locals,
		cookies,
		`/api/posts/${encodeURIComponent(slug)}`,
		{ method: "DELETE" },
	);
};
