# Technical Plan: Frontend Auth, Profile & Blog Admin UI (`apps/web`)

## Architecture Overview

```mermaid
flowchart LR
    Browser["Browser (/login, /admin, /blog)"] -->|"Same-origin HTTPS + HttpOnly Cookie"| AstroSSR["apps/web SSR Pages & /api/* BFF Routes"]
    AstroSSR -->|"Service Binding: env.API + Bearer JWT"| FastAPI["apps/api (FastAPI Worker)"]
    FastAPI --> D1[("Cloudflare D1")]
    FastAPI --> R2[("Cloudflare R2")]
```

## Session & Security Design
- Cookie name: `apolonsoft_session`
- Attributes: `httpOnly: true`, `sameSite: "lax"`, `path: "/"`, `secure: !import.meta.env.DEV`, `maxAge: 86400`
- All `/api/session/*` and `/api/cms/*` endpoints use `export const prerender = false;` and proxy through `apiFetch(locals, ...)` so `env.API` Service Binding is used in Cloudflare Workers and `http://127.0.0.1:8787` in local dev.
- `resolveImageUrl` returns relative `/api/images/...` in production (served via `src/pages/api/images/[...key].ts`) and `PUBLIC_API_URL` (or `http://127.0.0.1:8787`) in local dev if `PUBLIC_API_URL` is set, or same-origin `/api/images/...` everywhere! Using same-origin `/api/images/...` everywhere works in both local dev and production.

## UI Design Tokens
Follow `apps/web/src/styles/global.css` & `DESIGN.md`:
- Background: `--color-cream-paper` (`#f8f8f2`), Cards: `bg-white border border-studio-ink/15 rounded-xl`
- Primary action: `bg-studio-ink text-white rounded-lg`
- Status badges: `--color-mint-wash` (`#a4f4cf`) for Published, `--color-blush-tint` (`#ffc9c9`) for Draft/Errors, `--color-powder-blue` (`#bedbff`) for Info.

## Verification
- `npm run check --workspace=apps/web` (`astro build && tsc && wrangler deploy --dry-run`)
- `cd apps/api && uv run pytest -v`
- Live local E2E check against `npm run dev`.
