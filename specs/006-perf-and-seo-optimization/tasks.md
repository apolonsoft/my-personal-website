# Tasks: Page-Load Performance & SEO Optimization

Execute **strictly one task at a time** inside `/home/ahmad/projects/my-personal-website-perf-seo`.

### Task 01: Backend API Payload Projection & Cache Headers
- [x] Completed
- **Full Description**: Add `include_content: bool = True` to `GET /api/posts` so list endpoints can omit full Markdown bodies, add SWR `Cache-Control` headers on public post endpoints (`private, no-store` on draft/admin responses), and add `ETag` + `If-None-Match` (`304 Not Modified`) on `GET /api/images/{key}`.
- **Technical Instructions**:
  1. In `apps/api/src/routers/posts.py`, add `response: Response` and `include_content: bool = True` to `list_posts`. When `include_content=False`, use `sqlalchemy.orm.defer(Post.content)` and construct `PostRead` with `content=""`.
  2. Set `response.headers["Cache-Control"] = "public, max-age=0, s-maxage=300, stale-while-revalidate=3600"` for public `list_posts` and `get_post` calls, and `"private, no-store"` when `include_drafts=True` or `not post.published`.
  3. In `apps/api/src/routers/images.py`, compute a deterministic weak `ETag` (`W/"{key}-{size}"` or SHA/len) in `get_image`, return `304 Not Modified` if `request.headers.get("if-none-match") == etag`, and include `ETag` on `200` responses.
  4. Add unit/integration tests in `apps/api/tests/test_posts.py` and `apps/api/tests/test_images.py`.
- **Files Touched**:
  - `apps/api/src/routers/posts.py`
  - `apps/api/src/routers/images.py`
  - `apps/api/tests/test_posts.py`
  - `apps/api/tests/test_images.py`
- **Verification Strategy**:
  ```bash
  uv run --project /home/ahmad/projects/my-personal-website-perf-seo/apps/api pytest /home/ahmad/projects/my-personal-website-perf-seo/apps/api/tests -v
  ```
- **Prepared Git Commit**:
  ```text
  perf(api): add include_content projection, SWR cache headers, and image ETag support

  - Add include_content=false query option to GET /api/posts with deferred content loading
  - Set public SWR Cache-Control headers on published post reads and private no-store on drafts
  - Add deterministic ETag and 304 Not Modified handling on GET /api/images/{key}
  - Add pytest coverage in test_posts.py and test_images.py
  ```

---

### Task 02: Cloudflare Edge SWR Caching, Trailing-Slash Middleware & Instant CMS Purge
- [x] Completed
- **Full Description**: Implement Cloudflare `caches.default` SWR caching for public SSR pages and proxied R2 images, enforce canonical trailing slashes (`301`) on public `/blog*` HTML routes without breaking `/api/*` endpoints, set `private, no-store` on auth/admin routes, and purge edge cache keys immediately on CMS mutations.
- **Technical Instructions**:
  1. Create `apps/web/src/lib/cache.ts` with `PUBLIC_SWR_CACHE_CONTROL`, `isCacheablePublicPath`, `buildEdgeCacheKey` (stripping tracking query params), `matchEdgeCache`, `putEdgeCache` (via `waitUntil`), and `purgePublicCache`.
  2. Create `apps/web/src/middleware.ts` to handle `301` trailing-slash redirects for `/blog` and `/blog/<slug>`, `private, no-store` for `/admin`, `/login`, `/onboarding`, `/forgot-password`, `/reset-password`, and `caches.default` SWR read/write for cacheable public `GET` routes.
  3. Update `apps/web/src/pages/api/cms/posts.ts`, `apps/web/src/pages/api/cms/posts/[slug].ts`, and `apps/web/src/pages/api/cms/profile.ts` to call `purgePublicCache` via `waitUntil` after successful `POST`/`PATCH`/`DELETE`.
  4. Update `apps/web/src/pages/api/images/[...key].ts` to check `caches.default`, forward `If-None-Match` / `ETag`, and populate `caches.default` via `waitUntil`.
- **Files Touched**:
  - `apps/web/src/lib/cache.ts` (Created)
  - `apps/web/src/middleware.ts` (Created)
  - `apps/web/src/pages/api/cms/posts.ts` (Modified)
  - `apps/web/src/pages/api/cms/posts/[slug].ts` (Modified)
  - `apps/web/src/pages/api/cms/profile.ts` (Modified)
  - `apps/web/src/pages/api/images/[...key].ts` (Modified)
- **Verification Strategy**:
  ```bash
  ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp npm --prefix /home/ahmad/projects/my-personal-website-perf-seo run check
  ```
- **Prepared Git Commit**:
  ```text
  perf(web): add Cloudflare edge SWR caching, trailing-slash middleware, and CMS cache purge

  - Add src/lib/cache.ts for caches.default read/write/purge with waitUntil
  - Add src/middleware.ts for 301 trailing-slash normalization, private route headers, and edge SWR
  - Purge affected public routes on CMS post and profile mutations
  - Add edge cache lookup and ETag forwarding to /api/images/[...key]
  ```

---

### Task 03: Critical Rendering Path, Bundle Reduction & Unused Asset Cleanup
- [x] Completed
- **Full Description**: Eliminate render-blocking CSS, enable hover link prefetching, use `include_content=false` and `limit=2` on list/home queries, replace static `Skills.tsx` with `Skills.astro`, optimize image `fetchpriority`/`loading`/`decoding` attributes, lazy-load `PostEditorModal` on `/admin`, and remove verified unused starter packages/assets.
- **Technical Instructions**:
  1. Bootstrap workspace deps in `/home/ahmad/projects/my-personal-website-perf-seo` (`npm ci`) if `node_modules` is absent, then remove `@astrojs/mdx` and `@astrojs/sitemap` from `apps/web/package.json` and update `package-lock.json`.
  2. Update `apps/web/astro.config.mjs`: set `site: "https://www.apolonsoft.dev"`, `prefetch: { defaultStrategy: "hover" }`, `build: { inlineStylesheets: "always" }`, and remove `mdx()` / `sitemap()` integrations.
  3. Update `apps/web/src/lib/posts.ts` to accept `{ limit?: number; includeContent?: boolean }` (defaulting `include_content=false`), and update `apps/web/src/pages/index.astro` to pass `{ limit: 2 }`.
  4. Create `apps/web/src/components/Skills.astro`, update `apps/web/src/pages/index.astro` to import it, and delete `apps/web/src/components/Skills.tsx`.
  5. Add `fetchpriority="high"` + `decoding="async"` to the hero `<img>` in `BlogPost.astro`, `loading="lazy"` + `decoding="async"` in `blog/index.astro`, and `decoding="async"` in `index.astro`.
  6. Lazy-load `PostEditorModal` with `React.lazy` + `<Suspense>` in `apps/web/src/components/admin/AdminDashboard.tsx`.
  7. Delete unused `apps/web/src/components/LocalTime.astro`, `apps/web/public/blog-placeholder-*.jpg`, and `apps/web/public/fonts/atkinson-*.woff` (preserving `apps/web/src/content/blog/*.md` for `seed_posts.py`).
- **Files Touched**:
  - `apps/web/astro.config.mjs`, `apps/web/package.json`, `package-lock.json`
  - `apps/web/src/lib/posts.ts`, `apps/web/src/pages/index.astro`, `apps/web/src/pages/blog/index.astro`, `apps/web/src/layouts/BlogPost.astro`
  - `apps/web/src/components/Skills.astro` (Created), `apps/web/src/components/Skills.tsx` (Deleted)
  - `apps/web/src/components/admin/AdminDashboard.tsx`
  - `apps/web/src/components/LocalTime.astro` (Deleted), `apps/web/public/blog-placeholder-*.jpg` (Deleted), `apps/web/public/fonts/atkinson-*.woff` (Deleted)
- **Verification Strategy**:
  ```bash
  ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp npm --prefix /home/ahmad/projects/my-personal-website-perf-seo run check && uv run --project /home/ahmad/projects/my-personal-website-perf-seo/apps/api pytest /home/ahmad/projects/my-personal-website-perf-seo/apps/api/tests/test_seed.py -v
  ```
- **Prepared Git Commit**:
  ```text
  perf(web): inline critical CSS, enable hover prefetch, split admin editor, and remove unused assets

  - Set canonical site URL, inlineStylesheets: always, and hover prefetch in astro.config.mjs
  - Pass include_content=false and limit=2 from getPosts on list/home pages
  - Convert static Skills.tsx to zero-runtime Skills.astro and lazy-load PostEditorModal
  - Add fetchpriority/loading/decoding image hints and remove unused starter assets/packages
  ```

---

### Task 04: Technical & On-Page SEO Metadata, Structured Data, Sitemap & 404
- [x] Completed
- **Full Description**: Add canonical URL normalization and Schema.org JSON-LD builders, upgrade `BaseHead.astro` with full OpenGraph/Twitter/Article/robots tags and a branded `1200x630` fallback `og-default.png`, add dynamic `/sitemap.xml` and `/robots.txt`, mark auth/admin pages `noindex, nofollow`, and add a styled `404.astro` page.
- **Technical Instructions**:
  1. Generate `apps/web/public/og-default.png` (`1200x630` PNG matching `DESIGN.md`).
  2. Create `apps/web/public/robots.txt` allowing `/` and disallowing `/admin`, `/api/`, `/login`, `/onboarding`, `/forgot-password`, `/reset-password` with `Sitemap: https://www.apolonsoft.dev/sitemap.xml`.
  3. Create `apps/web/src/lib/seo.ts` (`toCanonicalUrl`, `serializeJsonLd`, `buildHomeJsonLd`, `buildBlogIndexJsonLd`, `buildBlogPostingJsonLd`).
  4. Update `apps/web/src/components/BaseHead.astro`, `apps/web/src/layouts/Page.astro`, and `apps/web/src/layouts/BlogPost.astro` to emit canonical URLs, `robots`, `og:site_name`, `og:locale`, default `/og-default.png`, `article:*` meta tags, Twitter card tags, and JSON-LD scripts.
  5. Wire JSON-LD in `apps/web/src/pages/index.astro`, `apps/web/src/pages/blog/index.astro`, and `apps/web/src/layouts/BlogPost.astro` (passing `slug` from `blog/[...slug].astro`).
  6. Add `noindex` to `login.astro`, `onboarding.astro`, `forgot-password.astro`, `reset-password.astro`, and `admin/index.astro`.
  7. Create `apps/web/src/pages/sitemap.xml.ts` and `apps/web/src/pages/404.astro`, and update `apps/web/src/pages/blog/[...slug].astro` to render a `404` HTML page instead of plain text.
- **Files Touched**:
  - `apps/web/public/og-default.png` (Created), `apps/web/public/robots.txt` (Created)
  - `apps/web/src/lib/seo.ts` (Created), `apps/web/src/pages/sitemap.xml.ts` (Created), `apps/web/src/pages/404.astro` (Created)
  - `apps/web/src/components/BaseHead.astro`, `apps/web/src/layouts/Page.astro`, `apps/web/src/layouts/BlogPost.astro`
  - `apps/web/src/pages/index.astro`, `apps/web/src/pages/blog/index.astro`, `apps/web/src/pages/blog/[...slug].astro`
  - `apps/web/src/pages/login.astro`, `apps/web/src/pages/onboarding.astro`, `apps/web/src/pages/forgot-password.astro`, `apps/web/src/pages/reset-password.astro`, `apps/web/src/pages/admin/index.astro`
- **Verification Strategy**:
  ```bash
  ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp npm --prefix /home/ahmad/projects/my-personal-website-perf-seo run check
  ```
- **Prepared Git Commit**:
  ```text
  feat(seo): add canonical metadata, JSON-LD structured data, dynamic sitemap, robots.txt, and 404 page

  - Add branded 1200x630 og-default.png and robots.txt
  - Add src/lib/seo.ts with canonical trailing-slash helper and Schema.org JSON-LD builders
  - Extend BaseHead, Page, and BlogPost with full OpenGraph, Twitter, Article, and robots meta tags
  - Add dynamic SSR /sitemap.xml endpoint, styled 404.astro, and noindex on auth/admin routes
  ```

---

### Task 05: End-to-End Performance & SEO Verification & Walkthrough
- [x] Completed
- **Full Description**: Run the full backend and frontend verification suites in `/home/ahmad/projects/my-personal-website-perf-seo`, verify live HTTP responses, headers, redirects, sitemap, robots.txt, JSON-LD, and Chrome DevTools performance trace, confirm `/home/ahmad/projects/my-personal-website` remains completely clean on `main`, and write `walkthrough.md`.
- **Technical Instructions**:
  1. Run `uv run --project /home/ahmad/projects/my-personal-website-perf-seo/apps/api pytest /home/ahmad/projects/my-personal-website-perf-seo/apps/api/tests -v`.
  2. Run `ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp npm --prefix /home/ahmad/projects/my-personal-website-perf-seo run check`.
  3. Verify `git -C /home/ahmad/projects/my-personal-website status --short` is empty.
  4. Start the local worktree stack (or `astro preview`) and verify live endpoints (`/`, `/blog`, `/blog/`, `/blog/<slug>/`, `/sitemap.xml`, `/robots.txt`, `/login`, `/nonexistent`) and Core Web Vitals.
  5. Write `walkthrough.md` in the artifact directory.
- **Files Touched**:
  - Artifact `walkthrough.md`
- **Verification Strategy**:
  ```bash
  git -C /home/ahmad/projects/my-personal-website status --short && uv run --project /home/ahmad/projects/my-personal-website-perf-seo/apps/api pytest /home/ahmad/projects/my-personal-website-perf-seo/apps/api/tests -v && ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp npm --prefix /home/ahmad/projects/my-personal-website-perf-seo run check
  ```
- **Prepared Git Commit**:
  ```text
  docs(specs): mark perf and SEO verification complete
  ```
