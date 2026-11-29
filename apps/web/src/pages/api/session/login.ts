import type { APIRoute, AstroCookies } from "astro";
import { apiFetch, proxyJsonResponse } from "../../../lib/api";
import { setSessionCookie } from "../../../lib/session";

export const prerender = false;

export async function handleSessionAuthPost(
	upstreamPath: string,
	request: Request,
	locals: App.Locals,
	cookies: AstroCookies,
): Promise<Response> {
	const body = await request.text();
	const upstream = await apiFetch(locals, upstreamPath, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body,
	});

	if (!upstream.ok) {
		return proxyJsonResponse(upstream);
	}

	const data = (await upstream.json()) as {
		access_token: string;
		expires_in?: number;
		user: unknown;
	};
	setSessionCookie(cookies, data.access_token, data.expires_in);
	return new Response(JSON.stringify({ user: data.user }), {
		status: upstream.status,
		headers: { "Content-Type": "application/json" },
	});
}

export const POST: APIRoute = async ({ request, locals, cookies }) => {
	return handleSessionAuthPost("/api/auth/login", request, locals, cookies);
};
