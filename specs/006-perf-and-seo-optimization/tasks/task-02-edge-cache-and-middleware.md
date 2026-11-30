# Task 02: Cloudflare Edge SWR Caching, Trailing-Slash Middleware & Instant CMS Purge

- [x] Completed

## Full Description
Implement Cloudflare `caches.default` SWR caching for public SSR pages and proxied R2 images, enforce canonical trailing slashes (`301`) on public `/blog*` HTML routes without breaking `/api/*` endpoints, set `private, no-store` on auth/admin routes, and purge edge cache keys immediately on CMS mutations.

## Files Touched
- `apps/web/src/lib/cache.ts` (Created)
- `apps/web/src/middleware.ts` (Created)
- `apps/web/src/pages/api/cms/posts.ts` (Modified)
- `apps/web/src/pages/api/cms/posts/[slug].ts` (Modified)
- `apps/web/src/pages/api/cms/profile.ts` (Modified)
- `apps/web/src/pages/api/images/[...key].ts` (Modified)

## Verification Strategy
```bash
ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp npm --prefix /home/ahmad/projects/my-personal-website-perf-seo run check
```
