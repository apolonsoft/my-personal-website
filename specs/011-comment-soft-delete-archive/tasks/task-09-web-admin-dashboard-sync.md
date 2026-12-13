### Task 09: Sync `AdminDashboard` post counts with lifecycle & bulk actions

- [x] Completed

**Description**
Update `apps/web/src/components/admin/AdminDashboard.tsx` to replace delta-based comment count updates with exact `handlePostCommentCountSet(postId: number, commentCount: number)` passed to `CommentsModeration` as `onPostCountSet`.

**Rationale**
Single and bulk archive, restore, approve, and trash mutations return exact recomputed `comment_count` values from the backend; setting the exact count keeps the `Posts` tab and `PostEditorModal` completely drift-free (`plan.md` § Frontend & BFF Design).

**Technical Instructions**
1. In `apps/web/src/components/admin/AdminDashboard.tsx`:
   - Replace `handlePostCommentCountDelta(postId: number, delta: number)` with:
     ```ts
     function handlePostCommentCountSet(postId: number, commentCount: number) {
     	setPosts((prev) =>
     		prev.map((post) =>
     			post.id === postId
     				? { ...post, comment_count: Math.max(0, commentCount) }
     				: post,
     		),
     	);
     }
     ```
   - Pass `onPostCountSet={handlePostCommentCountSet}` to `<CommentsModeration />`.

**Files Touched**
- Modified: `apps/web/src/components/admin/AdminDashboard.tsx`

**Verification Strategy**
```bash
npm run check:web
```
Build, `tsc`, and `wrangler deploy --dry-run` succeed with 0 errors.

**Prepared Git Commit**
```text
feat(web): sync exact post comment counts in AdminDashboard

- Replace delta-only count updates with exact onPostCountSet handler from CommentsModeration
- Verified: npm run check:web
```
