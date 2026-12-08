### Task 09: Visitor ID cookie helper

- [x] Completed

**Description**
Create `apps/web/src/lib/visitor.ts` that reads or issues the anonymous visitor cookie.

**Rationale**
Spec FR-1 / FR-7: opaque, `HttpOnly` visitor ID issued only by engagement requests (never on cached HTML); callers need to know whether the cookie was just created.

**Technical Instructions**
```ts
import type { AstroCookies } from "astro";

export const VISITOR_COOKIE_NAME = "apolonsoft_vid";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getOrCreateVisitorId(cookies: AstroCookies): { id: string; isNew: boolean } {
	const existing = cookies.get(VISITOR_COOKIE_NAME)?.value;
	if (existing && UUID_RE.test(existing)) return { id: existing, isNew: false };
	const id = crypto.randomUUID();
	cookies.set(VISITOR_COOKIE_NAME, id, {
		httpOnly: true, sameSite: "lax", path: "/", secure: !import.meta.env.DEV, maxAge: ONE_YEAR_SECONDS,
	});
	return { id, isNew: true };
}
```
Match the cookie options style of `setSessionCookie` in `lib/session.ts`.

**Files Touched**
- Created: `apps/web/src/lib/visitor.ts`

**Verification Strategy**
```bash
npm run check
```

**Prepared Git Commit**
```text
feat(web): add anonymous visitor id cookie helper

- getOrCreateVisitorId reads apolonsoft_vid or issues a random UUID
  (HttpOnly, SameSite=Lax, Secure outside dev, 1 year) and reports isNew
- Verified: npm run check
```
