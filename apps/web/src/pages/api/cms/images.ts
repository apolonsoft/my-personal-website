import type { APIRoute } from "astro";
import { proxyAuthenticatedRequest } from "../../../lib/session";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals, cookies }) => {
	const formData = await request.formData();
	return proxyAuthenticatedRequest(locals, cookies, "/api/images", {
		method: "POST",
		body: formData,
	});
};
