import type { APIRoute } from "astro";
import { handleSessionAuthPost } from "./login";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals, cookies }) => {
	return handleSessionAuthPost("/api/auth/onboarding", request, locals, cookies);
};
