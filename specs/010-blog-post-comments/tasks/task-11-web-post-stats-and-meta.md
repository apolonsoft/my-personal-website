### Task 11: Display approved comment counts in `PostMeta` & `/blog/` cards

- [x] Completed

**Description**
Extend `EngagementStats` in `apps/web/src/lib/engagement.ts`, map `comment_count` and `comments_enabled` in `apps/web/src/lib/posts.ts`, and render the approved comment count in `apps/web/src/components/PostMeta.astro`.

**Rationale**
Surfaces approved comment counts in `PostMeta` and `/blog/` list cards (`spec.md` US-6, FR-10) while keeping `PostEngagement.tsx` clean and `/blog/` server-rendered with zero extra JS.

**Technical Instructions**
1. In `apps/web/src/lib/engagement.ts`:
   - Add optional `comments?: number;` to `EngagementStats` (leaving `EngagementState` unchanged so `PostEngagement.tsx` requires no edits).
2. In `apps/web/src/lib/posts.ts`:
   - Add `commentsEnabled: boolean;` to `BlogPostData`.
   - In `mapApiPost`, populate `stats.comments: post.comment_count ?? 0` and `commentsEnabled: post.comments_enabled ?? true`.
3. In `apps/web/src/components/PostMeta.astro`:
   - Build `statItems` with `[stats.views, 'view']`, `[stats.likes, 'like']`, `[stats.dislikes, 'dislike']`, plus `...(stats.comments !== undefined ? ([[stats.comments, 'comment']] as const) : [])` so callers without `comments` still compile and callers with `stats.comments` (like `/blog/index.astro`) display `· N comments` / `· 1 comment`.
4. Confirm `apps/web/src/pages/blog/index.astro` already passes `stats={data.stats}` to `<PostMeta />`, and `apps/web/src/layouts/BlogPost.astro` continues using `<PostMeta {category} date={pubDate} />` + live `PostEngagement` / `PostComments`.

**Files Touched**
- Modified: `apps/web/src/lib/engagement.ts`
- Modified: `apps/web/src/lib/posts.ts`
- Modified: `apps/web/src/components/PostMeta.astro`

**Verification Strategy**
```bash
npm run check:web
```
Build, `tsc`, and `wrangler deploy --dry-run` succeed with 0 errors.

**Prepared Git Commit**
```text
feat(web): surface approved comment counts on PostMeta and blog list cards

- Add optional comments counter to EngagementStats and map comment_count/comments_enabled in posts.ts
- Render comment count alongside views, likes, and dislikes in PostMeta.astro
- Verified: npm run check:web
```
