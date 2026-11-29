# Plan 005: Codebase Wiki via Git Worktree

## Architecture
- **Git Remote**: `wiki` -> `https://github.com/apolonsoft/my-personal-website.wiki.git`
- **Git Worktree**: `.wiki/` checked out on branch `wiki` (tracking `wiki/master` if initialized on GitHub, otherwise `--orphan -b wiki`).
- **Ignore Rule**: `/.wiki/` added to root `.gitignore`.
- **Wiki Structure (`.wiki/`)**:
  - `Home.md` — Project overview, tech stack table, navigation, high-level Mermaid diagram
  - `_Sidebar.md` — GitHub Wiki sidebar navigation
  - `_Footer.md` — Repository & maintenance footer
  - `Architecture.md` — Monorepo layout, Cloudflare Service Binding (`env.API`), D1, R2, Email Sending, request-flow Mermaid diagram
  - `Backend-API.md` — FastAPI Python Worker, lazy ASGI init, routers (`health`, `auth`, `profile`, `posts`, `images`), SQLModel models, Alembic -> D1 migrations
  - `Frontend-and-Admin-UI.md` — Astro 5 SSR + React + Tailwind, BFF routes (`/api/session/*`, `/api/cms/*`, `/api/images/[...key]`), cookie auth, Admin UI, `DESIGN.md` tokens
  - `Local-Development.md` — Prerequisites, `npm run dev`, local D1 migrations, seeding, `pytest`, `npm run check`
  - `Deployment-and-CI-CD.md` — `.github/workflows/deploy.yml`, Cloudflare/GitHub secrets, and Wiki worktree push/update workflow

## Affected Files
- Modified: `.gitignore`
- Created (in `.wiki/` worktree branch `wiki`): 8 Markdown files listed above
- Created (Spec-Kit): `specs/005-github-wiki-worktree/*`
