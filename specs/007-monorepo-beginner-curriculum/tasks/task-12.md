### Task 12: Lesson 12 — Connecting Astro to FastAPI (Service Bindings)

- [ ] Pending

#### Full Description
Branch from `lesson/11-css-and-tailwind` into `lesson/12-service-bindings-and-dev-workflow` and teach Server-Side Rendering (SSR) on Cloudflare, Cloudflare Service Bindings (`env.API`), and running both servers together with `scripts/dev.mjs`.

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-12-service-bindings-and-dev-workflow` from `lesson/11-css-and-tailwind`.
2. Add `apps/web/wrangler.json` (`services` binding to `my-personal-website-api`), `apps/web/src/lib/api.ts`, `apps/web/src/lib/posts.ts`, and root `scripts/dev.mjs`.
3. Write `LESSON.md` and `lessons/12-service-bindings-and-dev-workflow.md` (≤ 750 words), verify, and commit.

#### Files Touched
- `../my-personal-website-lessons/lesson-12-service-bindings-and-dev-workflow/apps/web/wrangler.json` (Created)
- `../my-personal-website-lessons/lesson-12-service-bindings-and-dev-workflow/apps/web/src/lib/api.ts` (Created)
- `../my-personal-website-lessons/lesson-12-service-bindings-and-dev-workflow/apps/web/src/lib/posts.ts` (Created)
- `../my-personal-website-lessons/lesson-12-service-bindings-and-dev-workflow/scripts/dev.mjs` (Created)
- `../my-personal-website-lessons/lesson-12-service-bindings-and-dev-workflow/package.json` (Modified)
- `../my-personal-website-lessons/lesson-12-service-bindings-and-dev-workflow/LESSON.md` (Modified)
- `../my-personal-website-lessons/lesson-12-service-bindings-and-dev-workflow/lessons/12-service-bindings-and-dev-workflow.md` (Created)

#### Verification Strategy
```bash
wc -w ../my-personal-website-lessons/lesson-12-service-bindings-and-dev-workflow/LESSON.md && git -C ../my-personal-website-lessons/lesson-12-service-bindings-and-dev-workflow status
```

#### Prepared Git Commit
```text
docs(lesson-12): add Cloudflare Service Bindings and dev orchestrator lesson

- Add apps/web/wrangler.json, API client helpers, and scripts/dev.mjs
- Write <= 5-minute Lesson 12 guide on SSR and Service Bindings
- Verified worktree status and word count <= 750
```
