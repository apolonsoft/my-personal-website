### Task 04: Comments service lifecycle operations, sweeps & unit tests

- [x] Completed

**Description**
Update `apps/api/src/comments.py` so public queries and `recompute_comment_count` exclude trashed and archived comments, replace hard-delete behavior with `soft_delete_comment`, add `archive_comment`, `restore_comment`, `permanently_delete_comment`, `empty_trash`, `apply_bulk_comment_action`, `archive_stale_comments`, and `purge_expired_trash`, and add unit tests in `apps/api/tests/test_comments_service.py`.

**Rationale**
Implements all lifecycle transitions, retention sweeps, and atomic counter invariants in the service layer so business rules are tested independently of HTTP (`spec.md` FR-2..FR-6).

**Technical Instructions**
1. In `apps/api/src/comments.py`:
   - Add helper `_active_comment_clauses()` returning `(PostComment.deleted_at.is_(None), PostComment.archived_at.is_(None))`.
   - Update `recompute_comment_count(session, post_id)`: count `PostComment.id` where `post_id == post_id`, `status == "approved"`, `deleted_at.is_(None)`, `archived_at.is_(None)`.
   - Update `list_public_comments`: apply `_active_comment_clauses()` to both `my_pending` and `approved_rows` queries.
   - Keep `check_guest_rate_limit` querying all `PostComment` rows for `visitor_hash` (so trashed/archived rows still enforce rate limits).
   - Update `list_admin_comments`:
     - Accept `status_filter: Literal["pending", "approved", "archived", "trash", "all"] = "pending"`.
     - Compute `pending_count` (`status == "pending"`, active), `archived_count` (`deleted_at.is_(None)`, `archived_at.is_not(None)`), and `trash_count` (`deleted_at.is_not(None)`).
     - Filter query per tab:
       - `"pending"`: `status == "pending"` + active
       - `"approved"`: `status == "approved"` + active
       - `"archived"`: `deleted_at.is_(None)` + `archived_at.is_not(None)`
       - `"trash"`: `deleted_at.is_not(None)`
       - `"all"`: `deleted_at.is_(None)` (active + archived, keeping Trash isolated)
     - Join `Post` (`Post.slug, Post.title, Post.comment_count`) and pass `post_comment_count` into `to_admin_comment_read`.
   - Update `approve_comment(session, comment)`: raise `HTTPException(409, "Restore comment before approving.")` if `comment.deleted_at is not None or comment.archived_at is not None`.
   - Add lifecycle functions:
     - `soft_delete_comment(session: Session, comment: PostComment, deleted_by: Literal["visitor", "admin"]) -> PostComment`: raise `409` if already trashed; set `deleted_at = now`, `deleted_by = deleted_by`, `archived_at = None`, `updated_at = now`, flush, recompute `comment_count`, commit, refresh.
     - `archive_comment(session: Session, comment: PostComment) -> PostComment`: raise `409` if `comment.deleted_at is not None`; if `comment.archived_at is None`, set `archived_at = now`, `updated_at = now`, flush, recompute `comment_count`, commit, refresh.
     - `restore_comment(session: Session, comment: PostComment) -> PostComment`: clear `deleted_at = None`, `deleted_by = None`, `archived_at = None`, set `updated_at = now`, flush, recompute `comment_count`, commit, refresh.
     - `permanently_delete_comment(session: Session, comment: PostComment) -> None`: raise `400` `"Only trashed comments can be permanently deleted."` if `comment.deleted_at is None`; `session.delete(comment)` and `session.commit()`.
     - `empty_trash(session: Session) -> int`: execute `delete(PostComment).where(PostComment.deleted_at.is_not(None))`, commit, return deleted rowcount.
     - `apply_bulk_comment_action(session: Session, comment_ids: list[int], action: CommentBulkAction) -> BulkCommentActionResponse`: deduplicate `comment_ids`, query matching `PostComment` rows + `Post` rows, apply valid transitions in one transaction (`approve`, `archive`, `trash`, `restore`, `permanent_delete`), recompute `comment_count` for affected `post_id`s, commit, and return `BulkCommentActionResponse`.
     - `archive_stale_comments(session: Session, now: datetime, archive_after_days: int) -> int`: if `archive_after_days <= 0`, return `0`; compute `cutoff = _as_utc(now) - timedelta(days=archive_after_days)`; find distinct `post_id`s where `deleted_at.is_(None)`, `archived_at.is_(None)`, `created_at <= cutoff`; if empty return `0`; update `archived_at = now, updated_at = now`, recompute `comment_count` for each `post_id`, commit, return updated rowcount.
     - `purge_expired_trash(session: Session, now: datetime, retention_days: int) -> int`: if `retention_days <= 0`, return `0`; compute `cutoff = _as_utc(now) - timedelta(days=retention_days)`; delete rows where `deleted_at.is_not(None)` and `deleted_at <= cutoff`; commit if `rowcount > 0`, return deleted count.
   - Retain `delete_comment_and_recompute` as a thin wrapper or update any callers cleanly (check if any test imports it and update `test_comments_service.py` accordingly).
2. In `apps/api/tests/test_comments_service.py`:
   - Add unit tests for:
     - Soft delete sets `deleted_at`/`deleted_by`, excludes from `list_public_comments` (`items` and `my_pending`) and `comment_count`, while keeping rate-limit enforcement intact.
     - Archive & restore (both pending and approved comments restore to their exact prior `status`, updating `comment_count`).
     - Permanent delete guard (`400` on active comment; succeeds on trashed comment) and `empty_trash`.
     - `apply_bulk_comment_action` across mixed states (`approve`, `archive`, `trash`, `restore`, `permanent_delete`).
     - `archive_stale_comments` (archives old comments, updates `comment_count`, respects `0` disable).
     - `purge_expired_trash` (purges expired Trash, keeps recent Trash, respects `0` disable).

**Files Touched**
- Modified: `apps/api/src/comments.py`
- Modified: `apps/api/tests/test_comments_service.py`

**Verification Strategy**
```bash
cd apps/api && uv run pytest -q
```
All unit tests in `test_comments_service.py` and existing tests pass.

**Prepared Git Commit**
```text
feat(api): implement comment soft delete, archive, restore, bulk actions, and retention sweeps

- Exclude trashed and archived comments from public lists and recompute_comment_count
- Add soft_delete_comment, archive_comment, restore_comment, permanently_delete_comment, empty_trash, and apply_bulk_comment_action
- Add archive_stale_comments and purge_expired_trash maintenance helpers
- Add unit tests in apps/api/tests/test_comments_service.py
- Verified: cd apps/api && uv run pytest -q
```
