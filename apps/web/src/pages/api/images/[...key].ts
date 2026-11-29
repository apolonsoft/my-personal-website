import type { APIRoute } from "astro";
import { apiFetch } from "../../../lib/api";

export const prerender = false;

export const GET: APIRoute = async ({ params, locals }) => {
	const key = params.key;
	if (!key) {
		return new Response("Not Found", { status: 404 });
	}

	const upstream = await apiFetch(locals, `/api/images/${key}`);
	if (!upstream.ok) {
		return new Response(upstream.status === 404 ? "Not Found" : "Upstream Error", {
			status: upstream.status,
		});
	}

	return new Response(upstream.body, {
		status: 200,
		headers: {
			"Content-Type": upstream.headers.get("Content-Type") || "application/octet-stream",
			"Cache-Control":
				upstream.headers.get("Cache-Control") || "public, max-age=31536000, immutable",
		},
	});
};
