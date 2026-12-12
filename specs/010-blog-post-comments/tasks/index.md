# Tasks Roadmap: Blog Post Comments

> [!NOTE]
> Follow `.agent/rules/task-by-task.md` and `.agent/rules/task-documentation.md`: execute **strictly one task at a time** inside `/home/ahmad/projects/my-personal-website-blog-post-comments`, run its verification command, tick its checkbox here and in the task file, present a per-file changelog and the prepared Git commit command, then wait for approval before the next task.

Spec: [../spec.md](../spec.md) · Plan: [../plan.md](../plan.md)

## Preparatory Refactor
- [x] **Task 01**: [Refactor — restore clean `npm run check:web` baseline](./task-01-refactor-web-typecheck.md) *(zero functional change)*

## Backend (`apps/api`)
- [x] **Task 02**: [Comment models & Pydantic/SQLModel schemas](./task-02-comment-models.md)
- [ ] **Task 03**: [Migration `0004_post_comments` (Alembic + D1 SQL)](./task-03-comments-migration.md)
- [ ] **Task 04**: [Wire `comments_enabled` & comment cleanup in posts router](./task-04-posts-router-comments-fields.md)
- [ ] **Task 05**: [Comments service module & unit tests](./task-05-comments-service.md)
- [ ] **Task 06**: [Comments API router & integration tests](./task-06-comments-router.md)

## Frontend & BFF (`apps/web`)
- [ ] **Task 07**: [Web environment bindings & TypeScript API types](./task-07-web-env-and-api-types.md)
- [ ] **Task 08**: [Server-side Cloudflare Turnstile Siteverify helper](./task-08-web-turnstile-verify.md)
- [ ] **Task 09**: [Public comments BFF proxy routes](./task-09-web-public-comments-routes.md)
- [ ] **Task 10**: [Admin comments moderation BFF routes](./task-10-web-cms-comments-routes.md)
- [ ] **Task 11**: [Display approved comment counts in `PostMeta` & `/blog/` cards](./task-11-web-post-stats-and-meta.md)
- [ ] **Task 12**: [`PostComments` React island & mount on `BlogPost.astro`](./task-12-web-post-comments-island.md)
- [ ] **Task 13**: [Comment count & `comments_enabled` toggle in `PostEditorModal`](./task-13-web-admin-editor-toggle.md)
- [ ] **Task 14**: [Comments moderation tab in `AdminDashboard`](./task-14-web-admin-comments-tab.md)

## Verification
- [ ] **Task 15**: [Worker integration tests & end-to-end verification](./task-15-web-worker-tests.md)

## Shared Verification Commands
- API tests: `cd apps/api && uv run pytest -q`
- Web check: `npm run check:web` (from worktree root: astro build + `tsc` + wrangler dry-run)
- Web Worker tests: `node --test apps/web/tests/blog-highlighting.test.mjs apps/web/tests/comments.test.mjs`
