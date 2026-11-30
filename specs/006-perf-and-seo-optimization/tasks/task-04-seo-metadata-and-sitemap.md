# Task 04: Technical & On-Page SEO Metadata, Structured Data, Sitemap & 404

- [x] Completed

## Full Description
Add canonical URL normalization and Schema.org JSON-LD builders, upgrade `BaseHead.astro` with full OpenGraph/Twitter/Article/robots tags and a branded `1200x630` fallback `og-default.png`, add dynamic `/sitemap.xml` and `/robots.txt`, mark auth/admin pages `noindex, nofollow`, and add a styled `404.astro` page.

## Files Touched
- `apps/web/public/og-default.png` (Created), `apps/web/public/robots.txt` (Created)
- `apps/web/src/lib/seo.ts` (Created), `apps/web/src/pages/sitemap.xml.ts` (Created), `apps/web/src/pages/404.astro` (Created)
- `apps/web/src/components/BaseHead.astro`, `apps/web/src/layouts/Page.astro`, `apps/web/src/layouts/BlogPost.astro`
- `apps/web/src/pages/index.astro`, `apps/web/src/pages/blog/index.astro`, `apps/web/src/pages/blog/[...slug].astro`
- `apps/web/src/pages/login.astro`, `apps/web/src/pages/onboarding.astro`, `apps/web/src/pages/forgot-password.astro`, `apps/web/src/pages/reset-password.astro`, `apps/web/src/pages/admin/index.astro`

## Verification Strategy
```bash
ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp npm --prefix /home/ahmad/projects/my-personal-website-perf-seo run check
```
