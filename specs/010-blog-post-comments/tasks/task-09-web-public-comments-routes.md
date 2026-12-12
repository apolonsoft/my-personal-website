### Task 09: Public comments BFF proxy routes

- [x] Completed

**Description**
Create Astro BFF routes `apps/web/src/pages/api/comments/[slug].ts` (`GET`, `POST`) and `apps/web/src/pages/api/comments/[slug]/[id].ts` (`PATCH`, `DELETE`) bridging the browser (`PostComments` island) to `apps/api` over the `API` service binding.

**Rationale**
Browsers cannot call `apps/api` directly, and cached `/blog/<slug>/` HTML cannot issue cookies or vary by visitor (`spec.md` FR-1, FR-2, FR-3, FR-13). These routes manage the `apolonsoft_vid` cookie, enforce cookie presence on guest writes, verify Turnstile tokens, forward admin auth safely, and purge edge cache when public counts change.

**Technical Instructions**
1. Create `apps/web/src/pages/api/comments/[slug].ts`:
   - `export const prerender = false;`
   - Validate `slug` against `/^[a-z0-9]+(?:-[a-z0-9]+)*$/` (`400` on invalid).
   - `GET`:
     - Call `getOrCreateVisitorId(cookies)` and forward `X-Visitor-Id` plus optional `Authorization: Bearer <token>` (from `getSessionToken(cookies)`).
     - Forward `limit` and `offset` query params to `/api/posts/${encodeURIComponent(slug)}/comments`.
     - Return proxied JSON with `Cache-Control: private, no-store` (`502` on upstream fetch failure).
   - `POST`:
     - Parse JSON body safely (`400` on malformed JSON).
     - Check `body.as_admin === true`:
       - If true: require `getSessionToken(cookies)` (`401` if absent), forward `Authorization: Bearer <token>` and `X-Comment-As: admin` with `{ body: body.body ?? "" }`. If response is `201`, call `purgePublicCache(locals, request.url, [slug])`.
       - Otherwise (guest path):
         - Call `getOrCreateVisitorId(cookies)`; if `isNew`, return `400` `"Cookies are required to comment."` (matching `engagement/[slug].ts`).
         - Check honeypot (`typeof body.website === "string" && body.website.trim().length > 0` → `400` `"Invalid comment submission."`).
         - Extract client IP (`request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() || clientAddress || ""`).
         - Verify `body["cf-turnstile-response"]` via `verifyTurnstileToken({ token, remoteIp, expectedAction: "comment", locals })`; return `403` `"Verification failed. Please complete the challenge and try again."` on false.
         - Forward `X-Visitor-Id` and `{ author_name, body, website }` to `POST /api/posts/${encodeURIComponent(slug)}/comments` (do **not** forward `Authorization` on guest path).
     - Ensure `Cache-Control: private, no-store` on every response.
2. Create `apps/web/src/pages/api/comments/[slug]/[id].ts`:
   - `export const prerender = false;`
   - Validate `slug` and numeric `id` (`400` if invalid).
   - On both `PATCH` and `DELETE`:
     - Call `getOrCreateVisitorId(cookies)`; if `isNew`, return `400` `"Cookies are required to manage your comment."`.
     - Forward `X-Visitor-Id` to `PATCH`/`DELETE /api/posts/${encodeURIComponent(slug)}/comments/${id}`.
     - On `200`/`204`, call `purgePublicCache(locals, request.url, [slug])` so public counts stay fresh if an approved comment was edited/deleted.
     - Always set `Cache-Control: private, no-store`.

**Files Touched**
- Created: `apps/web/src/pages/api/comments/[slug].ts`
- Created: `apps/web/src/pages/api/comments/[slug]/[id].ts`

**Verification Strategy**
```bash
npm run check:web
```
Build, `tsc`, and `wrangler deploy --dry-run` succeed with 0 errors.

**Prepared Git Commit**
```text
feat(web): add public comments BFF routes with Turnstile and visitor cookie enforcement

- Add GET/POST /api/comments/[slug] handling visitor cookies, honeypot, Turnstile siteverify, and admin author comments
- Add PATCH/DELETE /api/comments/[slug]/[id] forwarding X-Visitor-Id and purging public cache on updates
- Enforce Cache-Control: private, no-store on all responses
- Verified: npm run check:web
```
