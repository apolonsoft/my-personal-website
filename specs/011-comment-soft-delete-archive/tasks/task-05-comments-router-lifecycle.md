### Task 05: Comments router lifecycle/bulk endpoints & integration tests

- [x] Completed

**Description**
Update `apps/api/src/routers/comments.py` to switch visitor and admin `DELETE` endpoints to soft delete, run automatic archive/purge sweeps on list reads, expose `/archive`, `/restore`, `/permanent`, `/trash`, and `/bulk` endpoints, and add full integration tests in `apps/api/tests/test_comments_api.py` and `apps/api/tests/test_posts.py`.

**Rationale**
Exposes the complete comment retention and bulk moderation HTTP contract while preserving backwards compatibility on public routes (`spec.md` FR-3, FR-5..FR-7).

**Technical Instructions**
1. In `apps/api/src/routers/comments.py`:
   - In `get_post_comments`: run `archive_stale_comments(session, utcnow(), get_settings(request).comment_archive_after_days)` and `session.refresh(post)` before calling `list_public_comments`.
   - In `edit_own_comment` (`PATCH`) and `delete_own_comment` (`DELETE`): return `404` if `comment.deleted_at is not None or comment.archived_at is not None`. In `delete_own_comment`, call `soft_delete_comment(session, comment, "visitor")` instead of hard deleting.
   - In `admin_list_comments` (`GET /api/comments`): accept `status: Literal["pending", "approved", "archived", "trash", "all"] = "pending"`, run `archive_stale_comments` and `purge_expired_trash` using `get_settings(request)` values before querying `list_admin_comments`.
   - Register static routes **before** `/{comment_id}` routes:
     - `POST /api/comments/bulk` (`Depends(require_admin)`) → `BulkCommentActionResponse` via `apply_bulk_comment_action`.
     - `DELETE /api/comments/trash` (`Depends(require_admin)`) → `TrashPurgeResponse` via `empty_trash`.
   - Update/add item routes (all `Depends(require_admin)`, returning `Cache-Control: private, no-store`):
     - `POST /api/comments/{comment_id}/approve` → `AdminCommentRead` (returns refreshed `post.comment_count`).
     - `POST /api/comments/{comment_id}/archive` → `AdminCommentRead` via `archive_comment`.
     - `POST /api/comments/{comment_id}/restore` → `AdminCommentRead` via `restore_comment`.
     - `DELETE /api/comments/{comment_id}` → soft-deletes via `soft_delete_comment(session, comment, "admin")` (`409` if already trashed), returns `204`.
     - `DELETE /api/comments/{comment_id}/permanent` → hard-deletes via `permanently_delete_comment` (`400` if not trashed), returns `204`.
2. In `apps/api/tests/test_comments_api.py`:
   - Update existing admin delete assertions to verify soft delete (moves to Trash, hidden from public, `comment_count == 0`, restorable).
   - Add integration tests covering:
     - Visitor soft delete moves comment to Trash (`deleted_by == "visitor"`), hides from `GET`, returns `404` on second `PATCH`/`DELETE`, keeps rate limit active, and is restorable by admin.
     - Admin archive/restore (including restoring approved vs pending comments, and `409` on approving archived/trashed comments).
     - Admin permanent delete (`400` on active comment, `204` on trashed comment) and `DELETE /api/comments/trash`.
     - `POST /api/comments/bulk` across all 5 actions (`401` unauthenticated, `422` empty/invalid action, updates `comment_count`).
     - Automatic 90-day archive sweep on `GET /api/posts/{slug}/comments` and `GET /api/comments`, and 30-day trash purge sweep on `GET /api/comments` (respecting `COMMENT_ARCHIVE_AFTER_DAYS` / `COMMENT_TRASH_RETENTION_DAYS`).
3. In `apps/api/tests/test_posts.py`:
   - Verify deleting a post that has archived and trashed comments cleans up all rows cleanly (`204`).

**Files Touched**
- Modified: `apps/api/src/routers/comments.py`
- Modified: `apps/api/tests/test_comments_api.py`
- Modified: `apps/api/tests/test_posts.py`

**Verification Strategy**
```bash
cd apps/api && uv run pytest -q
```
All backend unit and integration tests pass.

**Prepared Git Commit**
```text
feat(api): expose soft delete, archive, restore, bulk, and trash purge endpoints

- Switch visitor and admin DELETE comment endpoints to soft delete
- Add archive, restore, permanent delete, empty trash, and bulk moderation endpoints
- Run configurable age-based archive and trash-purge sweeps on list reads
- Add integration tests in test_comments_api.py and test_posts.py
- Verified: cd apps/api && uv run pytest -q
```
