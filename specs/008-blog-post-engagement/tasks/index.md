# Tasks Roadmap: Blog Post Views, Likes & Dislikes

> [!NOTE]
> Follow `.agent/rules/task-by-task.md` and `.agent/rules/task-documentation.md`: execute **strictly one task at a time** inside `/home/ahmad/projects/my-personal-website-blog-post-engagement`, run its verification command, tick its checkbox here and in the task file, present a per-file changelog and the prepared Git commit command, then wait for approval before the next task.

Spec: [../spec.md](../spec.md) · Plan: [../plan.md](../plan.md)

## Backend (`apps/api`)
- [x] **Task 01**: [Refactor — derive post list projection from `PostRead`](./task-01-refactor-post-list-projection.md) *(zero functional change)*
- [x] **Task 02**: [Engagement models & schemas](./task-02-engagement-models.md)
- [ ] **Task 03**: [Migration `0003_post_engagement` (Alembic + D1 SQL)](./task-03-engagement-migration.md)
- [ ] **Task 04**: [Engagement service module](./task-04-engagement-service.md)
- [ ] **Task 05**: [Engagement API router](./task-05-engagement-router.md)
- [ ] **Task 06**: [Delete engagement rows with their post](./task-06-delete-post-engagement.md)

## Frontend (`apps/web`)
- [ ] **Task 07**: [API types for counts & engagement](./task-07-web-api-types.md)
- [ ] **Task 08**: [Shared engagement helpers](./task-08-web-engagement-helpers.md)
- [ ] **Task 09**: [Visitor ID cookie helper](./task-09-web-visitor-cookie.md)
- [ ] **Task 10**: [Engagement proxy route](./task-10-web-engagement-route.md)
- [ ] **Task 11**: [Map counts into blog post data](./task-11-web-post-stats-mapping.md)
- [ ] **Task 12**: [`PostMeta` optional stats](./task-12-web-postmeta-stats.md)
- [ ] **Task 13**: [Counts on `/blog/` list cards](./task-13-web-blog-list-counts.md)
- [ ] **Task 14**: [`PostEngagement` React island](./task-14-web-engagement-island.md)
- [ ] **Task 15**: [Mount island on post page](./task-15-web-mount-island.md)
- [ ] **Task 16**: [Read-only counts in admin editor](./task-16-web-admin-editor-counts.md)

## Verification
- [ ] **Task 17**: [End-to-end local verification](./task-17-e2e-verification.md)

## Shared Verification Commands
- API tests: `cd apps/api && uv run pytest -q`
- Web: `npm run check` (from repo root: astro build + `tsc` + wrangler dry-run)
