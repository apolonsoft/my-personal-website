### Task 06: Admin comment lifecycle & bulk API types

- [x] Completed

**Description**
Extend `apps/web/src/lib/api.ts` with `archived_at`, `deleted_at`, `deleted_by`, `post_comment_count`, `archived_count`, `trash_count`, and request/response types for bulk comment actions and trash purge.

**Rationale**
Keeps Astro BFF routes, `CommentsModeration.tsx`, and `AdminDashboard.tsx` strictly typed against the updated `apps/api` responses (`plan.md` § Frontend & BFF Design).

**Technical Instructions**
1. In `apps/web/src/lib/api.ts`:
   - Export `ApiCommentDeletedBy = "visitor" | "admin";`.
   - Export `ApiCommentBulkAction = "approve" | "archive" | "trash" | "restore" | "permanent_delete";`.
   - Add to `ApiAdminComment`:
     ```ts
     post_comment_count: number;
     archived_at: string | null;
     deleted_at: string | null;
     deleted_by: ApiCommentDeletedBy | null;
     ```
   - Add to `ApiAdminCommentList`:
     ```ts
     archived_count: number;
     trash_count: number;
     ```
   - Export:
     ```ts
     export interface ApiAffectedPostCommentCount {
     	post_id: number;
     	post_slug: string;
     	comment_count: number;
     }

     export interface ApiCommentBulkResult {
     	updated_count: number;
     	affected_posts: ApiAffectedPostCommentCount[];
     }

     export interface ApiTrashPurgeResult {
     	deleted_count: number;
     }
     ```

**Files Touched**
- Modified: `apps/web/src/lib/api.ts`

**Verification Strategy**
```bash
npm run check:web
```
Build, `tsc`, and `wrangler deploy --dry-run` succeed with 0 errors.

**Prepared Git Commit**
```text
feat(web): add admin comment lifecycle and bulk moderation types

- Extend ApiAdminComment and ApiAdminCommentList with archive, trash, and post_comment_count fields
- Add ApiCommentBulkAction, ApiCommentBulkResult, and ApiTrashPurgeResult interfaces
- Verified: npm run check:web
```
