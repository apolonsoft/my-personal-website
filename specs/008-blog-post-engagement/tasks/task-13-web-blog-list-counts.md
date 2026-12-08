### Task 13: Counts on `/blog/` list cards

- [x] Completed

**Description**
Pass `stats` to `PostMeta` on each card in `apps/web/src/pages/blog/index.astro`.

**Rationale**
Spec US-4.

**Technical Instructions**
Change the card's `<PostMeta category={data.category} date={data.pubDate} />` to also pass `stats={data.stats}`. Nothing else.

**Files Touched**
- Modified: `apps/web/src/pages/blog/index.astro`

**Verification Strategy**
```bash
npm run check
```
Manual: `npm run dev`, open `http://localhost:4321/blog/` → each card shows `· N views · N likes · N dislikes`; layout doesn't wrap awkwardly at 375px width.

**Prepared Git Commit**
```text
feat(web): show engagement counts on blog list cards

- Pass data.stats to PostMeta on /blog/ cards
- Verified: npm run check + manual check of /blog/
```
