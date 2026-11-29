### Task 01: Session Cookie Helpers & Same-Origin R2 Image Proxy
- [x] Completed

#### Full Description
Create SSR session cookie and auth-state helpers in `apps/web/src/lib/session.ts`, add `authHeaders` / `forwardJsonResponse` utilities to `apps/web/src/lib/api.ts`, and add `apps/web/src/pages/api/images/[...key].ts` so R2 images stream same-origin through `apps/web` in both local dev and Cloudflare Workers.

#### Technical Instructions
1. Create `apps/web/src/lib/session.ts`:
   - `SESSION_COOKIE_NAME = "apolonsoft_session"`
   - `getSessionToken(cookies: AstroCookies): string | undefined`
   - `setSessionCookie(cookies: AstroCookies, token: string, maxAgeSeconds?: number): void` (`httpOnly: true, sameSite: "lax", path: "/", secure: !import.meta.env.DEV`)
   - `clearSessionCookie(cookies: AstroCookies): void`
   - `getOnboardingStatus(locals: App.Locals): Promise<boolean>` calling `GET /api/auth/onboarding/status`
   - `getAuthenticatedProfile(locals: App.Locals, cookies: AstroCookies): Promise<AdminProfile | null>` calling `GET /api/profile/me` with Bearer token from cookie.
2. Update `apps/web/src/lib/api.ts`:
   - Export `AdminProfile`, `ImageUploadResult`, `authHeaders(token)`, and `proxyJsonResponse(res: Response)`.
   - Update `resolveImageUrl` so `/api/images/...` resolves cleanly same-origin (or respects `PUBLIC_API_URL` when explicitly set).
3. Create `apps/web/src/pages/api/images/[...key].ts`:
   - `export const prerender = false;`
   - `GET`: forwards `GET /api/images/${key}` via `apiFetch(locals, ...)` and streams `res.body` with `Content-Type` and `Cache-Control` headers.

#### Files Touched
- **Created**: `apps/web/src/lib/session.ts`, `apps/web/src/pages/api/images/[...key].ts`
- **Modified**: `apps/web/src/lib/api.ts`

#### Verification Strategy
```bash
ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp npm run check --workspace=apps/web
```

#### Prepared Git Commit
```text
feat(web): add HttpOnly session helpers and same-origin R2 image proxy

- Add src/lib/session.ts for cookie management and SSR auth/onboarding checks
- Add AdminProfile types and proxy helpers to src/lib/api.ts
- Add GET /api/images/[...key] SSR proxy route for same-origin R2 image delivery
```
