### Task 15: Lesson 15 — SEO, Caching, RSS & Sitemap

- [ ] Pending

#### Full Description
Branch from `lesson/14-react-islands-and-admin-ui` into `lesson/15-seo-caching-and-rss` and teach search-engine metadata (Open Graph, canonical URLs, `sitemap.xml`, `rss.xml`), HTTP `Cache-Control` headers, and custom `404.astro` pages.

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-15-seo-caching-and-rss` from `lesson/14-react-islands-and-admin-ui`.
2. Add `apps/web/src/lib/seo.ts`, `apps/web/src/lib/cache.ts`, `apps/web/src/pages/sitemap.xml.ts`, `apps/web/src/pages/rss.xml.js`, and `apps/web/src/pages/404.astro`.
3. Write `LESSON.md` and `lessons/15-seo-caching-and-rss.md` (≤ 750 words), verify, and commit.

#### Files Touched
- `../my-personal-website-lessons/lesson-15-seo-caching-and-rss/apps/web/src/lib/seo.ts` (Created)
- `../my-personal-website-lessons/lesson-15-seo-caching-and-rss/apps/web/src/lib/cache.ts` (Created)
- `../my-personal-website-lessons/lesson-15-seo-caching-and-rss/apps/web/src/pages/sitemap.xml.ts` (Created)
- `../my-personal-website-lessons/lesson-15-seo-caching-and-rss/apps/web/src/pages/rss.xml.js` (Created)
- `../my-personal-website-lessons/lesson-15-seo-caching-and-rss/apps/web/src/pages/404.astro` (Created)
- `../my-personal-website-lessons/lesson-15-seo-caching-and-rss/LESSON.md` (Modified)
- `../my-personal-website-lessons/lesson-15-seo-caching-and-rss/lessons/15-seo-caching-and-rss.md` (Created)

#### Verification Strategy
```bash
wc -w ../my-personal-website-lessons/lesson-15-seo-caching-and-rss/LESSON.md && git -C ../my-personal-website-lessons/lesson-15-seo-caching-and-rss status
```

#### Prepared Git Commit
```text
docs(lesson-15): add SEO, caching, RSS, and sitemap lesson worktree

- Add seo.ts, cache.ts, sitemap.xml.ts, rss.xml.js, and 404.astro
- Write <= 5-minute Lesson 15 guide on SEO and HTTP caching
- Verified worktree status and word count <= 750
```
