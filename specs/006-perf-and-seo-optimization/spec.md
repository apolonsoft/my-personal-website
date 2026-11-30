# Feature Specification: Page-Load Performance & SEO Optimization

## Overview
Optimize page-load latency, Core Web Vitals (TTFB, FCP, LCP), and client/server asset payloads across `apps/web` and `apps/api`, while establishing full technical and on-page SEO for `https://www.apolonsoft.dev`. All work executes inside the isolated Git worktree `/home/ahmad/projects/my-personal-website-perf-seo` (branch `feat/perf-and-seo-optimization`).

## Clarifications & Decisions
1. **Canonical Domain & URL Convention**: `https://www.apolonsoft.dev` with trailing slashes enforced (`301` redirect + `<link rel="canonical">`) on public HTML routes (`/`, `/blog/`, `/blog/<slug>/`), leaving `/api/*`, `/rss.xml`, `/sitemap.xml`, `/robots.txt`, and auth routes untouched.
2. **Edge Caching & Invalidation**: Cloudflare Edge SWR caching (`Cache-Control: public, max-age=0, s-maxage=300, stale-while-revalidate=3600` + `caches.default`) on public SSR routes and `/api/images/*`, paired with instant cache purge via `waitUntil` whenever CMS posts or profile data mutate.
3. **Structured Data & Default Social Image**: `Organization` + `WebSite` JSON-LD on `/`, `Blog` + `BreadcrumbList` on `/blog/`, `BlogPosting` + `BreadcrumbList` on `/blog/<slug>/`, and a branded `1200x630` PNG fallback social card (`/og-default.png`).
4. **Bundle, Critical Path & Asset Cleanup**: Inline global Tailwind CSS (`inlineStylesheets: "always"`), enable hover link prefetching, convert static `Skills.tsx` to zero-runtime `Skills.astro`, code-split `PostEditorModal` on `/admin`, optimize image `fetchpriority`/`loading`/`decoding` attributes, and delete verified unused starter files (`blog-placeholder-*.jpg`, `atkinson-*.woff`, `LocalTime.astro`, `@astrojs/mdx`, `@astrojs/sitemap`).

## User Stories & Acceptance Criteria

### US-1: Fast Edge-Cached Page Loads & Lightweight List Payloads
- **Given** a visitor requests `/`, `/blog/`, `/blog/<slug>/`, `/sitemap.xml`, or `/rss.xml`,
- **When** the route is served by `apps/web`,
- **Then** list pages query `GET /api/posts?include_content=false` (with `limit=2` on `/`) without transferring full Markdown article bodies, responses carry SWR `Cache-Control` headers and populate `caches.default`, and subsequent CMS edits immediately purge affected edge cache keys.

### US-2: Zero Render-Blocking CSS, Optimized LCP & Reduced JS Bundles
- **Given** a browser loads any public page or `/admin`,
- **When** rendering begins,
- **Then** compact global CSS is inlined in `<head>`, `/` renders `Skills.astro` without React overhead, blog hero images set `fetchpriority="high"`, list thumbnails set `loading="lazy"` + `decoding="async"`, internal links prefetch on hover, and `/admin` lazy-loads `PostEditorModal` (`marked` + `sanitize-html`).

### US-3: Complete Technical & On-Page SEO
- **Given** search crawlers and social link unfurlers inspect `https://www.apolonsoft.dev`,
- **When** visiting public pages, `/sitemap.xml`, `/robots.txt`, missing slugs, or auth/admin routes,
- **Then**:
  - Canonical URLs, OpenGraph, Twitter/X cards, and RSS links resolve to `https://www.apolonsoft.dev` with trailing slashes on HTML pages.
  - Non-article pages include `og:image` (`https://www.apolonsoft.dev/og-default.png`) and article pages emit `article:published_time`, `article:modified_time`, and `article:section`.
  - Valid Schema.org JSON-LD renders on `/`, `/blog/`, and `/blog/<slug>/`.
  - `/sitemap.xml` dynamically lists `/`, `/blog/`, and all published `/blog/<slug>/` entries with `<lastmod>`, while `/robots.txt` references the sitemap and disallows `/admin`, `/api/`, and auth pages.
  - `/login`, `/onboarding`, `/forgot-password`, `/reset-password`, `/admin`, and `404` responses include `<meta name="robots" content="noindex, nofollow" />`.

## Boundaries & Non-Goals
- Primary repository checkout `/home/ahmad/projects/my-personal-website` (`main`) must remain untouched.
- No visual redesign, copy changes, D1 schema migrations, or third-party analytics scripts.
