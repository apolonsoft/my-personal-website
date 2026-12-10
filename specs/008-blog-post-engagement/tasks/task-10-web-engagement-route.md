### Task 10: Engagement proxy route

- [x] Completed

**Description**
Create `apps/web/src/pages/api/engagement/[slug].ts` with `POST` (record view → counts) and `PUT` (vote), forwarding to the API over the `API` binding.

**Rationale**
The browser can't reach `apps/api` directly; this route owns the visitor cookie, forwards identity/UA/admin session, and guarantees no caching (plan § Frontend Design).

**Technical Instructions**
1. `export const prerender = false;`
2. Helper:
   ```ts
   const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
   function json(status: number, body: unknown) { /* JSON Response with Cache-Control: private, no-store */ }
   async function forward(ctx, action: "view" | "vote", init: RequestInit, visitorId: string) {
   	const headers = new Headers(init.headers);
   	headers.set("X-Visitor-Id", visitorId);
   	headers.set("User-Agent", ctx.request.headers.get("user-agent") ?? "");
   	const token = getSessionToken(ctx.cookies);
   	if (token) headers.set("Authorization", `Bearer ${token}`);
   	const upstream = await apiFetch(ctx.locals, `/api/posts/${encodeURIComponent(slug)}/engagement/${action}`, { ...init, headers });
   	const res = await proxyJsonResponse(upstream);
   	res.headers.set("Cache-Control", "private, no-store");
   	return res;
   }
   ```
3. `POST`: validate slug (400 if invalid) → `getOrCreateVisitorId(cookies)` → `forward(..., "view", { method: "POST" }, id)`.
4. `PUT`: validate slug → `const { id, isNew } = getOrCreateVisitorId(cookies)`; if `isNew` return `json(400, { detail: "Cookies are required to vote." })` (FR-7) → else `forward(..., "vote", { method: "PUT", headers: { "Content-Type": "application/json" }, body: await request.text() }, id)`.
5. Wrap upstream calls in `try/catch` → `json(502, { detail: "Engagement service unavailable." })`.
6. Confirm `/api/engagement/*` is not matched by `isCacheablePublicPath` (it isn't — only `/blog/...` and tracked paths).

**Files Touched**
- Created: `apps/web/src/pages/api/engagement/[slug].ts`

**Verification Strategy**
```bash
npm run check
```
Manual (with `npm run dev` and API migrated + seeded):
```bash
curl -si -c /tmp/c -X POST http://localhost:4321/api/engagement/finding-a-type-scale | grep -iE "set-cookie|cache-control|view_count"
curl -si -b /tmp/c -X PUT -H 'Content-Type: application/json' -d '{"vote":"like"}' http://localhost:4321/api/engagement/finding-a-type-scale
curl -si -X PUT -H 'Content-Type: application/json' -d '{"vote":"like"}' http://localhost:4321/api/engagement/finding-a-type-scale   # → 400
```

**Prepared Git Commit**
```text
feat(web): add engagement proxy route for views and votes

- POST /api/engagement/[slug] records a view and returns counts
- PUT /api/engagement/[slug] sets/clears the visitor's vote; 400 when the
  visitor cookie was just issued (cookies blocked)
- Forwards X-Visitor-Id, User-Agent and admin session bearer; responses
  are private, no-store
- Verified: npm run check + manual curl against npm run dev
```
