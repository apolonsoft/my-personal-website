### Task 07: API types for counts & engagement

- [x] Completed

**Description**
Mirror the API changes in `apps/web/src/lib/api.ts` types.

**Rationale**
Type-safe consumption of counters (list, admin) and engagement responses (proxy, island).

**Technical Instructions**
1. Add to `ApiPost`: `view_count: number; like_count: number; dislike_count: number;`
2. Add:
   ```ts
   export type ApiVote = "like" | "dislike" | null;
   export interface ApiEngagement {
   	view_count: number;
   	like_count: number;
   	dislike_count: number;
   	my_vote: ApiVote;
   }
   ```

**Files Touched**
- Modified: `apps/web/src/lib/api.ts`

**Verification Strategy**
```bash
npm run check
```

**Prepared Git Commit**
```text
feat(web): add engagement fields to API types

- ApiPost gains view_count, like_count, dislike_count
- New ApiVote and ApiEngagement types for engagement endpoints
- Verified: npm run check
```
