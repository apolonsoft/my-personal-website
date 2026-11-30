# Technical Plan: Page-Load Performance & SEO Optimization

## Worktree & Environment
- **Worktree Path**: `/home/ahmad/projects/my-personal-website-perf-seo`
- **Branch**: `feat/perf-and-seo-optimization`
- **Primary Repo**: `/home/ahmad/projects/my-personal-website` (untouched on `main`)

## Architecture

```mermaid
flowchart LR
    Visitor["Visitor / Search Crawler"] --> MW["Astro Middleware (apps/web)"]
    MW -->|"Non-canonical path (/blog/post)"| R301["301 Redirect (/blog/post/)"]
    MW -->|"GET public route"| EdgeCache{"Cloudflare Edge Cache\n(caches.default)"}
    EdgeCache -->|"HIT"| FastResp["200 OK (0ms API/D1 cost)"]
    EdgeCache -->|"MISS / SWR"| SSR["Astro SSR + Inline CSS"]
    SSR -->|"limit & include_content=false"| FastAPI["FastAPI Worker (apps/api)"]
    FastAPI --> D1[("Cloudflare D1")]
    SSR -->|"waitUntil(cache.put)"| EdgeCache

    Admin["Admin UI (/admin)"] -->|"POST / PATCH / DELETE\n/api/cms/posts or profile"| BFF["Astro CMS BFF Routes"]
    BFF --> FastAPI
    BFF -->|"waitUntil(purgePublicCache)"| EdgeCache
```

## Affected Components & Files

1. **Backend API (`apps/api`)**:
   - `src/routers/posts.py`: `include_content: bool = True` query projection (`sqlalchemy.orm.defer(Post.content)`) and `Cache-Control` headers on `GET /api/posts` and `GET /api/posts/{slug}`.
   - `src/routers/images.py`: `ETag` generation and `If-None-Match` -> `304 Not Modified` handling on `GET /api/images/{key}`.
   - `tests/test_posts.py`, `tests/test_images.py`: Automated coverage for payload projection, cache headers, and conditional image requests.

2. **Edge Caching & Middleware (`apps/web`)**:
   - `src/lib/cache.ts`: `caches.default` wrapper, query-stripped cache keys, `waitUntil` storage, and `purgePublicCache`.
   - `src/middleware.ts`: `301` trailing-slash normalization on public `/blog*` HTML routes, `private, no-store` on auth/admin routes, and SWR edge caching on public GET routes.
   - `src/pages/api/cms/posts.ts`, `src/pages/api/cms/posts/[slug].ts`, `src/pages/api/cms/profile.ts`: Trigger `purgePublicCache` on successful mutations.
   - `src/pages/api/images/[...key].ts`: Edge cache lookup/write and `ETag` / `If-None-Match` support.

3. **Frontend Performance & Cleanup (`apps/web`)**:
   - `astro.config.mjs`: `site: "https://www.apolonsoft.dev"`, `prefetch: { defaultStrategy: "hover" }`, `build: { inlineStylesheets: "always" }`, remove unused `@astrojs/mdx` and `@astrojs/sitemap`.
   - `package.json` & `package-lock.json`: Remove `@astrojs/mdx` and `@astrojs/sitemap`.
   - `src/lib/posts.ts`: Support `{ limit, includeContent }` options (`include_content=false` default).
   - `src/components/Skills.astro` (replaces `src/components/Skills.tsx`).
   - `src/components/admin/AdminDashboard.tsx`: `React.lazy` code-splitting for `PostEditorModal`.
   - `src/layouts/BlogPost.astro`, `src/pages/index.astro`, `src/pages/blog/index.astro`: `fetchpriority="high"`, `loading="lazy"`, `decoding="async"`, and `limit: 2` on home page.
   - Delete unused `src/components/LocalTime.astro`, `public/blog-placeholder-*.jpg`, and `public/fonts/atkinson-*.woff`.

4. **Technical & On-Page SEO (`apps/web`)**:
   - `public/og-default.png`: Branded `1200x630` fallback OpenGraph PNG.
   - `public/robots.txt`: Crawler directives and sitemap pointer.
   - `src/pages/sitemap.xml.ts`: Dynamic SSR XML sitemap for `/`, `/blog/`, and published `/blog/<slug>/`.
   - `src/lib/seo.ts`: Canonical URL helper and escaped JSON-LD builders (`Organization`, `WebSite`, `Blog`, `BlogPosting`, `BreadcrumbList`).
   - `src/components/BaseHead.astro`, `src/layouts/Page.astro`, `src/layouts/BlogPost.astro`: Full OpenGraph, Twitter/X card, Article tags, `robots` directive, and JSON-LD script injection.
   - `src/pages/404.astro` & `src/pages/blog/[...slug].astro`: Styled `noindex` 404 page instead of plain-text 404.
   - `src/pages/login.astro`, `onboarding.astro`, `forgot-password.astro`, `reset-password.astro`, `admin/index.astro`: `noindex={true}`.

## Verification Strategy
- Backend tests: `uv run --project /home/ahmad/projects/my-personal-website-perf-seo/apps/api pytest /home/ahmad/projects/my-personal-website-perf-seo/apps/api/tests -v`
- Frontend build, typecheck & Worker dry-run: `npm --prefix /home/ahmad/projects/my-personal-website-perf-seo run check`
- Live HTTP/HTML/SEO/Lighthouse verification against the worktree stack + cleanliness check on `/home/ahmad/projects/my-personal-website`.
