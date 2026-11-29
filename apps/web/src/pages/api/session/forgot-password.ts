import type { APIRoute } from "astro";
import { apiFetch, proxyJsonResponse } from "../../../lib/api";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
	const upstream = await apiFetch(locals, "/api/auth/forgot-password", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: await request.text(),
	});
	return proxyJsonResponse(upstream);
};
