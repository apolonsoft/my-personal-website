### Task 10: Worker integration tests & end-to-end verification

- [x] Completed

**Description**
Extend `apps/web/tests/comments.test.mjs` to cover soft delete, archive, restore, permanent delete, bulk moderation, and Empty Trash through the Astro Cloudflare Worker runtime (`workerd`), and run the full backend, migration, static check, and Worker test suite across the worktree.

**Rationale**
Validates the full BFF proxy, auth checks, `Cache-Control: private, no-store` headers, and cache-purge contracts end-to-end in `workerd` (`spec.md` FR-5, FR-8).

**Technical Instructions**
1. In `apps/web/tests/comments.test.mjs`:
   - Update the stateful API Worker fixture (`buildApiFixtureSource`) to mirror `archived_at`, `deleted_at`, `deleted_by`, `post_comment_count`, `archived_count`, `trash_count`, `/api/comments/{id}/archive`, `/api/comments/{id}/restore`, `/api/comments/{id}/permanent`, `/api/comments/bulk`, `/api/comments/trash`, and soft-delete behavior on `DELETE /api/posts/{slug}/comments/{id}` and `DELETE /api/comments/{id}`.
   - Add Worker test cases verifying:
     - Visitor `DELETE /api/comments/{slug}/{id}` soft-deletes (hidden from subsequent `GET`, visible in `/api/cms/comments?status=trash` with `deleted_by: "visitor"`).
     - Admin `POST /api/cms/comments/{id}?action=archive` and `?action=restore` update visibility, return `Cache-Control: private, no-store`, and restore prior `status`.
     - Admin `DELETE /api/cms/comments/{id}` soft-deletes; `DELETE /api/cms/comments/{id}?permanent=true` fails (`400`) on non-trashed comments and succeeds (`204`) on trashed comments.
     - `POST /api/cms/comments/bulk` requires admin auth (`401` without) and applies bulk archive/restore/trash/permanent_delete cleanly.
     - `DELETE /api/cms/comments/trash` requires admin auth (`401` without) and empties Trash (`200`, `deleted_count`).
2. Run the complete verification suite from the worktree root:
   - `cd apps/api && uv run pytest -q`
   - `npm run db:migrate:local`
   - `npm run check:web`
   - `node --test apps/web/tests/blog-highlighting.test.mjs apps/web/tests/comments.test.mjs`

**Files Touched**
- Modified: `apps/web/tests/comments.test.mjs`

**Verification Strategy**
```bash
cd apps/api && uv run pytest -q && cd ../.. && npm run db:migrate:local && npm run check:web && node --test apps/web/tests/blog-highlighting.test.mjs apps/web/tests/comments.test.mjs
```
All backend tests, local D1 migrations, `npm run check:web`, and all Worker tests pass with zero failures.

**Prepared Git Commit**
```text
test(web): add Worker tests for comment soft delete, archive, restore, bulk, and trash purge

- Extend comments API fixture and workerd test suite in apps/web/tests/comments.test.mjs
- Verify full pytest, local D1 migration, npm run check:web, and node --test suites pass
- Verified: pytest, db:migrate:local, npm run check:web, and node --test
```
