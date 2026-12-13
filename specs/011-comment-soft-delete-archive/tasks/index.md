# Tasks Roadmap: Comment Soft Delete & Archive

> [!NOTE]
> Follow `.agent/rules/task-by-task.md` and `.agent/rules/task-documentation.md`: execute **strictly one task at a time** inside `/home/ahmad/projects/my-personal-website-comment-soft-delete-archive`, run its verification command, tick its checkbox here and in the task file, present a per-file changelog and the prepared Git commit command, then wait for approval before the next task.

Spec: [../spec.md](../spec.md) · Plan: [../plan.md](../plan.md)

## Preparatory Refactor
- [x] **Task 01**: [Refactor — extract shared `to_admin_comment_read` mapper](./task-01-refactor-admin-comment-mapper.md) *(zero functional change)*

## Backend (`apps/api`)
- [x] **Task 02**: [Comment lifecycle models, schemas & retention config](./task-02-comment-lifecycle-models-and-config.md)
- [x] **Task 03**: [Migration `0005_comment_soft_delete_archive` (Alembic + D1 SQL)](./task-03-comment-lifecycle-migration.md)
- [x] **Task 04**: [Comments service lifecycle operations, sweeps & unit tests](./task-04-comments-service-lifecycle.md)
- [ ] **Task 05**: [Comments router lifecycle/bulk endpoints & integration tests](./task-05-comments-router-lifecycle.md)

## Frontend & BFF (`apps/web`)
- [ ] **Task 06**: [Admin comment lifecycle & bulk API types](./task-06-web-comment-lifecycle-types.md)
- [ ] **Task 07**: [Admin CMS comment lifecycle, bulk & trash BFF routes](./task-07-web-cms-comment-lifecycle-routes.md)
- [ ] **Task 08**: [`CommentsModeration` Archived/Trash tabs, bulk actions & Empty Trash](./task-08-web-comments-moderation-ui.md)
- [ ] **Task 09**: [Sync `AdminDashboard` post counts with lifecycle & bulk actions](./task-09-web-admin-dashboard-sync.md)

## Verification
- [ ] **Task 10**: [Worker integration tests & end-to-end verification](./task-10-web-worker-lifecycle-tests.md)

## Shared Verification Commands
- API tests: `cd apps/api && uv run pytest -q`
- Web check: `npm run check:web` (from worktree root: astro build + `tsc` + wrangler dry-run)
- Web Worker tests: `node --test apps/web/tests/blog-highlighting.test.mjs apps/web/tests/comments.test.mjs`
