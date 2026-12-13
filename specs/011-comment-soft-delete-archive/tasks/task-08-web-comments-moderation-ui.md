### Task 08: `CommentsModeration` Archived/Trash tabs, bulk actions & Empty Trash

- [x] Completed

**Description**
Enhance `apps/web/src/components/admin/CommentsModeration.tsx` with `Archived` and `Trash` filter tabs (showing `Pending`, `Archived`, and `Trash` counts), single-row **Archive**, **Restore**, **Move to Trash**, and **Delete permanently** actions, an **Empty Trash** button, row selection checkboxes, and a contextual bulk moderation toolbar.

**Rationale**
Delivers the Studio Admin moderation, recovery, retention, and bulk-management UI (`spec.md` US-2, US-4, US-5).

**Technical Instructions**
1. In `apps/web/src/components/admin/CommentsModeration.tsx`:
   - Expand `CommentFilter` to `"pending" | "approved" | "archived" | "trash" | "all"`.
   - Update props: `{ onPendingCountChange: (count: number) => void; onPostCountSet: (postId: number, commentCount: number) => void }`.
   - Track `counts` (`pending`, `archived`, `trash`) from `ApiAdminCommentList` (`pending_count`, `archived_count`, `trash_count`), `selectedIds: Set<number>`, and `bulkBusy: boolean`. Clear `selectedIds` whenever `filter` changes or `loadComments` runs.
   - Filter bar: render tabs `Pending (N)`, `Approved`, `Archived (N)`, `Trash (N)`, `All` (`All` = non-trashed). On the `Trash` tab when `trashCount > 0`, show an **Empty Trash** button (`window.confirm`) calling `DELETE /api/cms/comments/trash`.
   - Selection & bulk toolbar:
     - When `items.length > 0`, show a `"Select all"` checkbox toggling all visible row IDs, plus per-row checkboxes.
     - When `selectedIds.size > 0`, render a contextual bulk action bar (`N selected`, **Clear**, and applicable action buttons: **Approve** when `pending`/`all`, **Archive** when not `archived`/`trash`, **Move to Trash** when not `trash`, **Restore** when `archived`/`trash`, **Delete permanently** with `window.confirm` when `trash`).
     - Bulk handler posts `{ ids: Array.from(selectedIds), action }` to `/api/cms/comments/bulk`, updates affected post counts via `onPostCountSet`, clears `selectedIds`, and reloads the current filter cleanly (`loadComments(filter)`).
   - Per-row metadata & buttons:
     - Show `Archived <date>` badge when `comment.archived_at !== null`, and `Trashed <date> (by <deleted_by>)` badge when `comment.deleted_at !== null`.
     - Active rows (`pending`/`approved`): **Approve** (if `pending`), **Archive**, **Move to Trash**.
     - `archived` rows: **Restore**, **Move to Trash**.
     - `trash` rows: **Restore**, **Delete permanently** (with `window.confirm`).
     - Call `onPostCountSet(updated.post_id, updated.post_comment_count)` after approve/archive/restore, and refresh or update counts cleanly after soft delete.

**Files Touched**
- Modified: `apps/web/src/components/admin/CommentsModeration.tsx`

**Verification Strategy**
```bash
npm run check:web
```
Build, `tsc`, and `wrangler deploy --dry-run` succeed with 0 errors.

**Prepared Git Commit**
```text
feat(web): add Archived/Trash tabs, bulk actions, and Empty Trash to CommentsModeration

- Add Archived and Trash filter tabs with live pending, archived, and trash counts
- Support Archive, Restore, Move to Trash, Delete permanently, and Empty Trash actions
- Add multi-select checkboxes and contextual bulk moderation toolbar
- Verified: npm run check:web
```
