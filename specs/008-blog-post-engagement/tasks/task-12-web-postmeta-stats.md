### Task 12: `PostMeta` optional stats

- [x] Completed

**Description**
Let `apps/web/src/components/PostMeta.astro` optionally render static counts after the date.

**Rationale**
Spec US-4 places counts next to the `PostMeta` date line on list cards, with zero JS.

**Technical Instructions**
1. Props: `interface Props { category: string; date: Date; stats?: EngagementStats }` (import type from `../lib/engagement`).
2. After `<FormattedDate {date} />`, when `stats` is set, render for each of `[stats.views, "view"]`, `[stats.likes, "like"]`, `[stats.dislikes, "dislike"]`:
   ```astro
   <span aria-hidden="true">·</span>
   <span aria-label={formatCountLabel(n, label)}>{formatCount(n)} {n === 1 ? label : `${label}s`}</span>
   ```
3. No change in output when `stats` is omitted (post page keeps current markup).

**Files Touched**
- Modified: `apps/web/src/components/PostMeta.astro`

**Verification Strategy**
```bash
npm run check
```

**Prepared Git Commit**
```text
feat(web): render optional engagement stats in PostMeta

- Optional stats prop shows compact views/likes/dislikes after the date
  with full-count aria-labels; unchanged output when omitted
- Verified: npm run check
```
