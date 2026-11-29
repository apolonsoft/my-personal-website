### Task 02: Auth BFF Proxy Routes (/api/session/*)
- [x] Completed

#### Full Description
Create the Astro SSR BFF proxy endpoints under `apps/web/src/pages/api/session/` for `login`, `onboarding`, `logout`, `forgot-password`, and `reset-password` so the browser authenticates via `HttpOnly` cookies without ever handling raw JWTs in client-side JS.

#### Technical Instructions
1. Create `apps/web/src/pages/api/session/login.ts` (`POST`, `prerender = false`):
   - Forward JSON body to `POST /api/auth/login` via `apiFetch`.
   - If `200`, extract `access_token` and `expires_in`, call `setSessionCookie(cookies, access_token, expires_in)`, and return `{ user }` (stripping `access_token` from client response). Otherwise forward error status/JSON.
2. Create `apps/web/src/pages/api/session/onboarding.ts` (`POST`, `prerender = false`):
   - Forward JSON body to `POST /api/auth/onboarding`.
   - If `201`, set `HttpOnly` session cookie and return `{ user }`.
3. Create `apps/web/src/pages/api/session/logout.ts` (`POST`, `prerender = false`):
   - Call `clearSessionCookie(cookies)` and return `200` `{"ok": true}`.
4. Create `apps/web/src/pages/api/session/forgot-password.ts` & `reset-password.ts` (`POST`, `prerender = false`):
   - Forward JSON payloads to `/api/auth/forgot-password` and `/api/auth/reset-password` and relay status + JSON.

#### Files Touched
- **Created**:
  - `apps/web/src/pages/api/session/login.ts`
  - `apps/web/src/pages/api/session/onboarding.ts`
  - `apps/web/src/pages/api/session/logout.ts`
  - `apps/web/src/pages/api/session/forgot-password.ts`
  - `apps/web/src/pages/api/session/reset-password.ts`

#### Verification Strategy
```bash
ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp npm run check --workspace=apps/web
```

#### Prepared Git Commit
```text
feat(web): add Astro SSR BFF auth proxy routes with HttpOnly session cookies

- Add /api/session/login, /onboarding, /logout, /forgot-password, and /reset-password
- Store HS256 JWTs in HttpOnly SameSite=Lax cookies without exposing tokens to client JS
```
