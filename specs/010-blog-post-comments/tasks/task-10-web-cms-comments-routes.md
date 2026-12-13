### Task 10: Admin comments moderation BFF routes

- [x] Completed

**Description**
Create authenticated Studio Admin BFF routes `apps/web/src/pages/api/cms/comments.ts` (`GET`) and `apps/web/src/pages/api/cms/comments/[id].ts` (`POST` approve, `DELETE`) proxying to `apps/api` and purging edge cache after moderation actions.

**Rationale**
Allows `AdminDashboard` to list, approve, and delete comments over the `API` binding without exposing bearer JWTs to browser JavaScript, while immediately refreshing cached `/blog/` and `/blog/<slug>/` counts (`spec.md` FR-11, FR-13).

**Technical Instructions**
1. Create `apps/web/src/pages/api/cms/comments.ts`:
   - `export const prerender = false;`
   - `GET`: forward `status`, `limit`, and `offset` query parameters using `proxyAuthenticatedRequest(locals, cookies, \`/api/comments?${params.toString()}\`)`, setting `Cache-Control: private, no-store` on the returned response.
2. Create `apps/web/src/pages/api/cms/comments/[id].ts`:
   - `export const prerender = false;`
   - Validate positive integer `id` (`400` if invalid).
   - `POST`: proxy to `POST /api/comments/${id}/approve` via `proxyAuthenticatedRequest`. If `response.ok`, parse `post_slug` from body (or read optional `post_slug` query param) and call `purgePublicCache(locals, request.url, [postSlug])`, returning the response with `Cache-Control: private, no-store`.
   - `DELETE`: proxy to `DELETE /api/comments/${id}` via `proxyAuthenticatedRequest`. If `response.ok`, call `purgePublicCache(locals, request.url, [url.searchParams.get("post_slug")])` and return with `Cache-Control: private, no-store`.

**Files Touched**
- Created: `apps/web/src/pages/api/cms/comments.ts`
- Created: `apps/web/src/pages/api/cms/comments/[id].ts`

**Verification Strategy**
```bash
npm run check:web
```
Build, `tsc`, and `wrangler deploy --dry-run` succeed with 0 errors.

**Prepared Git Commit**
```text
feat(web): add admin CMS comments moderation BFF routes

- Add GET /api/cms/comments to list pending, approved, or all comments
- Add POST/DELETE /api/cms/comments/[id] to approve or delete comments and purge edge cache
- Verified: npm run check:web
```
