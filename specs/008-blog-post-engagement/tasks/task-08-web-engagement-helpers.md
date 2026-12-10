### Task 08: Shared engagement helpers

- [x] Completed

**Description**
Create `apps/web/src/lib/engagement.ts` with pure helpers used by `PostMeta.astro`, the island and the admin editor.

**Rationale**
One place for number formatting, accessible labels and vote-transition math (spec US-1 compact numbers + aria labels, US-2 toggle rules). Must not import server-only modules so it can ship in the island bundle.

**Technical Instructions**
```ts
import type { ApiEngagement, ApiVote } from "./api"; // type-only

export interface EngagementStats { views: number; likes: number; dislikes: number }
export interface EngagementState extends EngagementStats { myVote: ApiVote }

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
export const formatCount = (n: number) => compact.format(n);
export const formatCountLabel = (n: number, singular: string) =>
	`${n.toLocaleString("en")} ${n === 1 ? singular : `${singular}s`}`;

export const fromApi = (e: ApiEngagement): EngagementState => ({ views: e.view_count, likes: e.like_count, dislikes: e.dislike_count, myVote: e.my_vote });

export const nextVote = (current: ApiVote, clicked: "like" | "dislike"): ApiVote =>
	current === clicked ? null : clicked;

export function applyVote(state: EngagementState, next: ApiVote): EngagementState {
	// remove current vote, add next vote; never below 0
}
```
Implement `applyVote` by decrementing the bucket of `state.myVote` (clamped at 0) and incrementing the bucket of `next`.

**Files Touched**
- Created: `apps/web/src/lib/engagement.ts`

**Verification Strategy**
```bash
npm run check
```
Plus a quick sanity run (no test runner in repo):
`node --experimental-strip-types -e "import('./apps/web/src/lib/engagement.ts').then(m=>{console.log(m.formatCount(1234), m.nextVote('like','like'), m.applyVote({views:1,likes:1,dislikes:0,myVote:'like'},'dislike'))})"` → `1.2K null { views: 1, likes: 0, dislikes: 1, myVote: 'dislike' }`.

**Prepared Git Commit**
```text
feat(web): add shared engagement formatting and vote helpers

- formatCount (compact) and formatCountLabel (accessible full count)
- fromApi mapper, nextVote toggle rule, applyVote optimistic count math
- Verified: npm run check
```
