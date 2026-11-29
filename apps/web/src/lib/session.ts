import type { AstroCookies } from "astro";
import { apiFetch, authHeaders, proxyJsonResponse, type AdminProfile } from "./api";

export const SESSION_COOKIE_NAME = "apolonsoft_session";

export function getSessionToken(cookies: AstroCookies): string | undefined {
	return cookies.get(SESSION_COOKIE_NAME)?.value;
}

export function setSessionCookie(
	cookies: AstroCookies,
	token: string,
	maxAgeSeconds = 86_400,
): void {
	cookies.set(SESSION_COOKIE_NAME, token, {
		httpOnly: true,
		sameSite: "lax",
		path: "/",
		secure: !import.meta.env.DEV,
		maxAge: maxAgeSeconds,
	});
}

export function clearSessionCookie(cookies: AstroCookies): void {
	cookies.delete(SESSION_COOKIE_NAME, { path: "/" });
}

export async function getOnboardingStatus(locals?: App.Locals): Promise<boolean> {
	try {
		const res = await apiFetch(locals, "/api/auth/onboarding/status");
		if (!res.ok) {
			return true;
		}
		const data = (await res.json()) as { initialized?: boolean };
		return Boolean(data.initialized);
	} catch {
		return true;
	}
}

export async function getAuthenticatedProfile(
	locals: App.Locals | undefined,
	cookies: AstroCookies,
): Promise<AdminProfile | null> {
	const token = getSessionToken(cookies);
	if (!token) {
		return null;
	}
	try {
		const res = await apiFetch(locals, "/api/profile/me", {
			headers: authHeaders(token),
		});
		if (!res.ok) {
			return null;
		}
		return (await res.json()) as AdminProfile;
	} catch {
		return null;
	}
}

export async function proxyAuthenticatedRequest(
	locals: App.Locals | undefined,
	cookies: AstroCookies,
	upstreamPath: string,
	init: RequestInit = {},
): Promise<Response> {
	const token = getSessionToken(cookies);
	if (!token) {
		return new Response(JSON.stringify({ detail: "Unauthorized" }), {
			status: 401,
			headers: { "Content-Type": "application/json" },
		});
	}

	const headers = new Headers(init.headers);
	headers.set("Authorization", `Bearer ${token}`);
	const upstream = await apiFetch(locals, upstreamPath, { ...init, headers });
	return proxyJsonResponse(upstream);
}
