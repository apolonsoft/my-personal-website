### Task 07: Admin CMS comment lifecycle, bulk & trash BFF routes

- [x] Completed

**Description**
Update `apps/web/src/pages/api/cms/comments/[id].ts` to support `approve`, `archive`, `restore`, and `permanent` delete actions, and create `apps/web/src/pages/api/cms/comments/bulk.ts` and `apps/web/src/pages/api/cms/comments/trash.ts` with `Cache-Control: private, no-store` and public cache purging.

**Rationale**
Exposes all comment lifecycle and bulk endpoints to `CommentsModeration.tsx` over the `API` binding without leaking admin tokens (`spec.md` FR-5, FR-8).

**Technical Instructions**
1. In `apps/web/src/pages/api/cms/comments/[id].ts`:
   - Map `action` query param (`approve` | `archive` | `restore`, defaulting to `"approve"`):
     - Reject invalid `action` values with `400` (`"Invalid comment action."`).
     - Proxy `POST` to `/api/comments/${id}/${action}` via `proxyAuthenticatedRequest`.
     - If `response.ok`, resolve `post_slug` from JSON body or `?post_slug=` and call `purgePublicCache(locals, request.url, [postSlug])`.
   - In `DELETE`:
     - Check `const permanent = new URL(request.url).searchParams.get("permanent") === "true";`.
     - Proxy `DELETE` to `permanent ? \`/api/comments/${id}/permanent\` : \`/api/comments/${id}\``.
     - If `response.ok`, call `purgePublicCache(locals, request.url, [postSlug])`.
   - Always set `Cache-Control: private, no-store`.
2. Create `apps/web/src/pages/api/cms/comments/bulk.ts`:
   - `export const prerender = false;`
   - `POST`: forward JSON body via `proxyAuthenticatedRequest(locals, cookies, "/api/comments/bulk", { method: "POST", headers: { "Content-Type": "application/json" }, body: await request.text() })`.
   - If `response.ok`, parse `affected_posts` from `response.clone().json()` and call `purgePublicCache(locals, request.url, data.affected_posts.map((p) => p.post_slug))`.
   - Set `Cache-Control: private, no-store` (return `502` on upstream error).
3. Create `apps/web/src/pages/api/cms/comments/trash.ts`:
   - `export const prerender = false;`
   - `DELETE`: proxy via `proxyAuthenticatedRequest(locals, cookies, "/api/comments/trash", { method: "DELETE" })` with `Cache-Control: private, no-store` (`502` on upstream error).

**Files Touched**
- Modified: `apps/web/src/pages/api/cms/comments/[id].ts`
- Created: `apps/web/src/pages/api/cms/comments/bulk.ts`
- Created: `apps/web/src/pages/api/cms/comments/trash.ts`

**Verification Strategy**
```bash
npm run check:web
```
Build, `tsc`, and `wrangler deploy --dry-run` succeed with 0 errors.

**Prepared Git Commit**
```text
feat(web): add admin CMS comment archive, restore, permanent delete, bulk, and trash BFF routes

- Support action=approve|archive|restore and permanent=true on /api/cms/comments/[id]
- Add POST /api/cms/comments/bulk with edge cache purge for affected post slugs
- Add DELETE /api/cms/comments/trash to empty soft-deleted comments
- Verified: npm run check:web
```
