import type { APIRoute } from "astro";
import { purgePublicCache } from "../../../../lib/cache";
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
	const bodyText = await request.text();
	const response = await proxyAuthenticatedRequest(
		locals,
		cookies,
		`/api/posts/${encodeURIComponent(slug)}`,
		{
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: bodyText,
		},
	);
	if (response.ok) {
		let updatedSlug: string | undefined;
		try {
			updatedSlug = (JSON.parse(bodyText) as { slug?: string }).slug;
		} catch {
			updatedSlug = undefined;
		}
		purgePublicCache(locals, request.url, [slug, updatedSlug]);
	}
	return response;
};

export const DELETE: APIRoute = async ({ params, request, locals, cookies }) => {
	const slug = params.slug;
	if (!slug) {
		return new Response(JSON.stringify({ detail: "Missing slug" }), {
			status: 400,
			headers: { "Content-Type": "application/json" },
		});
	}
	const response = await proxyAuthenticatedRequest(
		locals,
		cookies,
		`/api/posts/${encodeURIComponent(slug)}`,
		{ method: "DELETE" },
	);
	if (response.ok) {
		purgePublicCache(locals, request.url, [slug]);
	}
	return response;
};
