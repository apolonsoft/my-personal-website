### Task 15: Mount island on post page

- [x] Completed

**Description**
Render `<PostEngagement>` next to `PostMeta` in `apps/web/src/layouts/BlogPost.astro`.

**Rationale**
Spec US-1 placement: "next to the date line".

**Technical Instructions**
1. `import PostEngagement from "../components/PostEngagement";`
2. Inside the header meta row, right after `<PostMeta {category} date={pubDate} />`:
   ```astro
   {slug && <PostEngagement slug={slug} client:load />}
   ```
   Keep the row's existing `flex flex-wrap items-center gap-x-2.5 gap-y-1` so it wraps cleanly on mobile.
3. Do not pass `stats` to `PostMeta` here (cached HTML would show stale counts next to live ones).

**Files Touched**
- Modified: `apps/web/src/layouts/BlogPost.astro`

**Verification Strategy**
```bash
npm run check
```
Manual: `npm run dev`, open a post → counts appear after load; Like toggles on/off; switching to Dislike moves the count; reload keeps your vote highlighted and view count unchanged (same day).

**Prepared Git Commit**
```text
feat(web): mount PostEngagement island on blog post pages

- Render PostEngagement (client:load) beside PostMeta in BlogPost layout
- Verified: npm run check + manual vote/reload check
```
