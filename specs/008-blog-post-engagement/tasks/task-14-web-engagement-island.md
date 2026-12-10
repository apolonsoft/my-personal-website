### Task 14: `PostEngagement` React island

- [x] Completed

**Description**
Create `apps/web/src/components/PostEngagement.tsx`: records a view on mount, shows live counts, and lets the reader like/dislike/undo.

**Rationale**
Spec US-1, US-2, US-3, FR-7. Lives client-side because post HTML is edge-cached.

**Technical Instructions**
1. Props: `{ slug: string }`. State: `state: EngagementState | null`, `pending: boolean`, `error: string | null`, `votingDisabled: boolean`.
2. `useEffect([slug])`: `fetch(\`/api/engagement/${encodeURIComponent(slug)}\`, { method: "POST", credentials: "same-origin" })` → on `ok`, `setState(fromApi(await res.json()))`; on failure leave `state` null (render nothing disruptive). Use an `AbortController`/`ignore` flag for cleanup. React StrictMode double-mount in dev is harmless (server dedupes per day).
3. `vote(clicked)`: guard `!state || pending`; `const next = nextVote(state.myVote, clicked)`; save `prev`; `setState(applyVote(state, next))`; `PUT` with `JSON.stringify({ vote: next })`; on `ok` → `setState(fromApi(json))`; on `400` → revert, `setVotingDisabled(true)`, `setError("Enable cookies to vote.")`; other failure → revert, `setError("Couldn't save your vote. Try again.")`.
4. Render (Tailwind classes consistent with `PostMeta`: `text-sm text-studio-ink/70`):
   - While `state === null`: a fixed-width invisible placeholder (`<span className="invisible" aria-hidden="true">· 0 views</span>`) to avoid layout shift.
   - Otherwise: `· <span aria-label={formatCountLabel(views,"view")}>{formatCount(views)} views</span>` then two `<button type="button">` (Like / Dislike) each with an inline SVG thumb icon (`aria-hidden`), visible compact count, `aria-pressed={state.myVote === "like"}`, `aria-label={\`Like (${formatCountLabel(likes,"like")})\`}`, `disabled={pending || votingDisabled}`, pressed style `bg-studio-ink text-white`, idle style `border border-studio-ink/25 hover:bg-studio-ink/5`, `rounded-full px-2.5 py-0.5`.
   - `error` → `<span role="status" className="text-xs">…</span>`.
5. Import only from `../lib/engagement` and types from `../lib/api` (no server modules).

**Files Touched**
- Created: `apps/web/src/components/PostEngagement.tsx`

**Verification Strategy**
```bash
npm run check
```
(Behavior verified after mounting in Task 15 and in Task 17.)

**Prepared Git Commit**
```text
feat(web): add PostEngagement island for live counts and voting

- Records a view on mount via /api/engagement/[slug] and shows live
  views/likes/dislikes with compact numbers and accessible labels
- Like/Dislike toggle buttons with aria-pressed, optimistic updates,
  revert on failure, disabled with hint when cookies are blocked
- Layout-stable placeholder while loading
- Verified: npm run check
```
