### Task 15: Worker integration tests & end-to-end verification

- [x] Completed

**Description**
Add `apps/web/tests/comments.test.mjs` using Wrangler's `createTestHarness` (`workerd`) with a local HTTP mock for Turnstile Siteverify and an in-memory API Worker fixture, and run the complete backend, migration, build/typecheck, and Worker test suite across the worktree.

**Rationale**
Verifies the full Astro + Cloudflare Worker runtime boundary (`spec.md` FR-1..FR-13): cookie issuance/rejection, honeypot rejection, Turnstile pass/fail/action/hostname/replay checks, forged session rejection, admin author comment creation, visitor edit/delete, admin moderation, and SSR HTML rendering.

**Technical Instructions**
1. Create `apps/web/tests/comments.test.mjs`:
   - Spin up a tiny `node:http` mock server for `TURNSTILE_SITEVERIFY_URL` (supporting valid single-use tokens, replayed tokens, wrong action, wrong hostname, and upstream error status).
   - Build a minimal stateful Worker fixture (similar to `apps/web/tests/fixtures/blog-api.mjs`) simulating `/api/posts`, `/api/posts/{slug}`, `/api/posts/{slug}/comments`, `/api/comments`, `/api/comments/{id}/approve`, `/api/comments/{id}`, and `/api/profile/me`.
   - Configure Wrangler `createTestHarness` with `bindingOverrides: { API: "comments-api-fixture" }` and `TURNSTILE_SECRET`, `TURNSTILE_HOSTNAMES`, `TURNSTILE_SITEVERIFY_URL`, `PUBLIC_TURNSTILE_SITEKEY`.
   - Test cases:
     1. `/blog/` renders approved `comment_count` inside `PostMeta`; `/blog/<slug>/` mounts `PostComments` island markup.
     2. `GET /api/comments/<slug>` returns `200`, `Cache-Control: private, no-store`, and sets `apolonsoft_vid` cookie.
     3. `POST /api/comments/<slug>` without cookie is rejected (`400`, sets cookie); with cookie + non-empty `website` honeypot is rejected (`400`).
     4. `POST /api/comments/<slug>` with invalid, wrong-action, wrong-hostname, or replayed Turnstile token fails closed (`403`).
     5. `POST /api/comments/<slug>` with cookie + valid single-use Turnstile token succeeds (`201`, `status: "pending"`), and `X-Visitor-Id` is forwarded to API.
     6. `POST /api/comments/<slug>` with `{ as_admin: true }` and forged/missing `apolonsoft_session` returns `401` (never falls back to guest); with valid admin cookie returns `201` (`is_author: true`, `status: "approved"`).
     7. `PATCH` and `DELETE /api/comments/<slug>/<id>` require visitor cookie (`400` without) and forward `X-Visitor-Id`.
     8. `/api/cms/comments` (`GET`) and `/api/cms/comments/<id>` (`POST` approve, `DELETE`) require admin session (`401` without, `200`/`204` with) and return `Cache-Control: private, no-store`.
2. Run full verification suite from the worktree root:
   - `cd apps/api && uv run pytest -q`
   - `npm run db:migrate:local`
   - `npm run check:web`
   - `node --test apps/web/tests/blog-highlighting.test.mjs apps/web/tests/comments.test.mjs`

**Files Touched**
- Created: `apps/web/tests/comments.test.mjs`

**Verification Strategy**
```bash
cd apps/api && uv run pytest -q && cd ../.. && npm run db:migrate:local && npm run check:web && node --test apps/web/tests/blog-highlighting.test.mjs apps/web/tests/comments.test.mjs
```
All backend tests, local D1 migrations, Astro/TSC/Wrangler dry-run checks, and Worker integration tests pass with zero failures.

**Prepared Git Commit**
```text
test(web): add Worker integration tests for blog post comments

- Add apps/web/tests/comments.test.mjs covering Turnstile siteverify, honeypot, visitor cookies, admin auth, moderation BFF routes, and SSR rendering
- Verify full pytest, local D1 migration, npm run check:web, and workerd test suites pass
- Verified: pytest, db:migrate:local, npm run check:web, and node --test
```
