import type { AstroCookies } from "astro";

export const VISITOR_COOKIE_NAME = "apolonsoft_vid";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getOrCreateVisitorId(cookies: AstroCookies): {
	id: string;
	isNew: boolean;
} {
	const existing = cookies.get(VISITOR_COOKIE_NAME)?.value;
	if (existing && UUID_RE.test(existing)) {
		return { id: existing, isNew: false };
	}

	const id = crypto.randomUUID();
	cookies.set(VISITOR_COOKIE_NAME, id, {
		httpOnly: true,
		sameSite: "lax",
		path: "/",
		secure: !import.meta.env.DEV,
		maxAge: ONE_YEAR_SECONDS,
	});
	return { id, isNew: true };
}
