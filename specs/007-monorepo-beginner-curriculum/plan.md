# Technical Plan: Beginner Monorepo Curriculum

## Architecture Overview
- **Git Branch Topology**:
  - `lesson/01-monorepo-basics` is created as an **orphan branch** via `git worktree add --orphan -b lesson/01-monorepo-basics ../my-personal-website-lessons/lesson-01-monorepo-basics`.
  - Each subsequent lesson `lesson/NN-<slug>` is created via `git worktree add -b lesson/NN-<slug> ../my-personal-website-lessons/lesson-NN-<slug> lesson/(NN-1)-<prev-slug>`.
- **Directory Layout**:
  - Sibling directory: `/home/ahmad/projects/my-personal-website-lessons/`
  - Master index: `/home/ahmad/projects/my-personal-website-lessons/README.md`
  - Worktrees: `lesson-01-monorepo-basics` through `lesson-16-cicd-and-deploy`
- **Inside Each Worktree**:
  - `LESSON.md` (current lesson guide, ≤ 750 words)
  - `lessons/NN-<slug>.md` (cumulative archive of all lessons up to `NN`)
  - Progressive source & configuration files matching the real monorepo stack (`apps/api` Python 3.12 + FastAPI + SQLModel + Alembic + Cloudflare Workers/D1/R2/Email; `apps/web` Astro 5 + React 19 + Tailwind CSS v4 + Cloudflare Service Bindings; `.github/workflows/deploy.yml`).

## Curriculum Breakdown (16 Tasks)
1. **Task 01**: Lesson 01 — Monorepo Basics (`lesson/01-monorepo-basics`) + sibling `README.md`
2. **Task 02**: Lesson 02 — Python Basics & `uv` (`lesson/02-python-and-uv`)
3. **Task 03**: Lesson 03 — Your First FastAPI Endpoint (`lesson/03-first-fastapi-endpoint`)
4. **Task 04**: Lesson 04 — Running Python on Cloudflare Workers (`lesson/04-cloudflare-python-workers`)
5. **Task 05**: Lesson 05 — Databases with SQLModel & Cloudflare D1 (`lesson/05-sqlmodel-and-d1-database`)
6. **Task 06**: Lesson 06 — Database Migrations: Alembic to D1 (`lesson/06-database-migrations`)
7. **Task 07**: Lesson 07 — Building Blog CRUD Endpoints (`lesson/07-blog-crud-endpoints`)
8. **Task 08**: Lesson 08 — Storing Images in Cloudflare R2 (`lesson/08-cloudflare-r2-images`)
9. **Task 09**: Lesson 09 — Authentication, Passwords, JWTs & Email (`lesson/09-auth-jwt-and-email`)
10. **Task 10**: Lesson 10 — Your First Astro Page & Layouts (`lesson/10-astro-pages-and-layouts`)
11. **Task 11**: Lesson 11 — Styling with CSS & Tailwind CSS v4 (`lesson/11-css-and-tailwind`)
12. **Task 12**: Lesson 12 — Connecting Astro to FastAPI via Service Bindings (`lesson/12-service-bindings-and-dev-workflow`)
13. **Task 13**: Lesson 13 — Rendering Blog Pages & Safe Markdown (`lesson/13-blog-pages-and-markdown`)
14. **Task 14**: Lesson 14 — Interactive React Islands & Admin UI (`lesson/14-react-islands-and-admin-ui`)
15. **Task 15**: Lesson 15 — SEO, Caching, RSS & Sitemap (`lesson/15-seo-caching-and-rss`)
16. **Task 16**: Lesson 16 — Automated Testing & CI/CD with GitHub Actions (`lesson/16-cicd-and-deploy`)

## Verification Strategy
- Every task checks:
  1. `git worktree list` shows the new worktree on `lesson/NN-<slug>`.
  2. `wc -w ../my-personal-website-lessons/lesson-NN-<slug>/LESSON.md` is ≤ 750 words.
  3. Worktree commit is clean (`git -C ... status`).
  4. Milestone tasks run `uv run pytest -v` (backend) or `npm run build` / `npm run check` (frontend).
  5. Main repo `git status` shows no unintended app modifications.
