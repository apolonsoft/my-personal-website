# Task 03: Critical Rendering Path, Bundle Reduction & Unused Asset Cleanup

- [x] Completed

## Full Description
Eliminate render-blocking CSS, enable hover link prefetching, use `include_content=false` and `limit=2` on list/home queries, replace static `Skills.tsx` with `Skills.astro`, optimize image `fetchpriority`/`loading`/`decoding` attributes, lazy-load `PostEditorModal` on `/admin`, and remove verified unused starter packages/assets.

## Files Touched
- `apps/web/astro.config.mjs`, `apps/web/package.json`, `package-lock.json`
- `apps/web/src/lib/posts.ts`, `apps/web/src/pages/index.astro`, `apps/web/src/pages/blog/index.astro`, `apps/web/src/layouts/BlogPost.astro`
- `apps/web/src/components/Skills.astro` (Created), `apps/web/src/components/Skills.tsx` (Deleted)
- `apps/web/src/components/admin/AdminDashboard.tsx`
- `apps/web/src/components/LocalTime.astro` (Deleted), `apps/web/public/blog-placeholder-*.jpg` (Deleted), `apps/web/public/fonts/atkinson-*.woff` (Deleted)

## Verification Strategy
```bash
ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp npm --prefix /home/ahmad/projects/my-personal-website-perf-seo run check && uv run --project /home/ahmad/projects/my-personal-website-perf-seo/apps/api pytest /home/ahmad/projects/my-personal-website-perf-seo/apps/api/tests/test_seed.py -v
```
