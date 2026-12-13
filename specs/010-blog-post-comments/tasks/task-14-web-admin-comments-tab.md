### Task 14: Comments moderation tab in `AdminDashboard`

- [x] Completed

**Description**
Create `apps/web/src/components/admin/CommentsModeration.tsx` and wire a **Comments** tab (with live pending count indicator) into `apps/web/src/components/admin/AdminDashboard.tsx`.

**Rationale**
Provides the Studio Admin moderation workflow (`spec.md` US-5, FR-11) to review pending reader comments, filter by status, approve comments, or delete spam/unwanted comments.

**Technical Instructions**
1. Create `apps/web/src/components/admin/CommentsModeration.tsx`:
   - Props: `{ onPendingCountChange: (count: number) => void; onPostCountDelta: (postId: number, delta: number) => void }`.
   - State: `filter: "pending" | "approved" | "all"` (default `"pending"`), `items: ApiAdminComment[]`, `hasMore: boolean`, `nextOffset: number | null`, `loading: boolean`, `busyId: number | null`, `error: string | null`.
   - Fetch `/api/cms/comments?status=${filter}&limit=50&offset=0` when filter changes (and append on **Load more**). Update `onPendingCountChange(data.pending_count)` on every load.
   - Render filter buttons (`Pending`, `Approved`, `All`), empty state, and comment list rows showing:
     - Status badge (`Pending` vs `Approved`), optional `Author` badge, optional `(edited)` marker, author name, timestamp, and link to `/blog/${comment.post_slug}/` (`comment.post_title`).
     - Plain-text body (`whitespace-pre-line`).
     - **Approve** button (shown when `comment.status === "pending"`): calls `POST /api/cms/comments/${comment.id}?post_slug=${encodeURIComponent(comment.post_slug)}`, updates `items`, decrements pending count, and calls `onPostCountDelta(comment.post_id, 1)`.
     - **Delete** button (with `window.confirm`): calls `DELETE /api/cms/comments/${comment.id}?post_slug=${encodeURIComponent(comment.post_slug)}`, removes from `items`, adjusts pending count if `status === "pending"`, and calls `onPostCountDelta(comment.post_id, -1)` if `status === "approved"`.
2. In `apps/web/src/components/admin/AdminDashboard.tsx`:
   - Expand `activeTab` union to `"posts" | "comments" | "profile"`.
   - Track `pendingCommentsCount: number | null` (fetch `/api/cms/comments?status=pending&limit=1` once on mount to populate the badge immediately without blocking initial SSR).
   - Render the **Comments** tab button (`Comments` or `Comments (${pendingCommentsCount})`).
   - When `activeTab === "comments"`, render `<CommentsModeration />` and keep `posts` `comment_count` in sync via `onPostCountDelta`.

**Files Touched**
- Created: `apps/web/src/components/admin/CommentsModeration.tsx`
- Modified: `apps/web/src/components/admin/AdminDashboard.tsx`

**Verification Strategy**
```bash
npm run check:web
```
Build, `tsc`, and `wrangler deploy --dry-run` succeed with 0 errors.

**Prepared Git Commit**
```text
feat(web): add Comments moderation tab to Studio Admin dashboard

- Add CommentsModeration component with Pending/Approved/All filters, Approve, Delete, and pagination
- Wire Comments tab with pending badge and synced post comment counts in AdminDashboard.tsx
- Verified: npm run check:web
```
