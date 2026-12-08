### Task 11: Map counts into blog post data

- [x] Completed

**Description**
Expose counters on `BlogPostData` in `apps/web/src/lib/posts.ts`.

**Rationale**
`/blog/` cards (Task 13) render server-side from `getPosts`; they need counts in the mapped shape (spec US-4).

**Technical Instructions**
1. `import type { EngagementStats } from "./engagement";`
2. Add `stats: EngagementStats;` to `BlogPostData`.
3. In `mapApiPost` add:
   ```ts
   stats: {
   	views: post.view_count ?? 0,
   	likes: post.like_count ?? 0,
   	dislikes: post.dislike_count ?? 0,
   },
   ```
   (`?? 0` tolerates an API deployed before the migration.)
4. Check other consumers of `BlogPostData` (`BlogPost.astro` spreads `{...post.data}` — the extra `stats` prop is harmless; `rss.xml.js`, `sitemap.xml.ts`, `seo.ts` read named fields only).

**Files Touched**
- Modified: `apps/web/src/lib/posts.ts`

**Verification Strategy**
```bash
npm run check
```

**Prepared Git Commit**
```text
feat(web): map post engagement counters into BlogPostData

- BlogPostData.stats { views, likes, dislikes } from API counters,
  defaulting to 0 when absent
- Verified: npm run check
```
