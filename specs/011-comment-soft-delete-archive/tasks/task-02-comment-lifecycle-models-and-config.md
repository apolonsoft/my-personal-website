### Task 02: Comment lifecycle models, schemas & retention config

- [x] Completed

**Description**
Add soft-delete and archive columns (`archived_at`, `deleted_at`, `deleted_by`) to `PostComment`, expand `AdminCommentRead` and `AdminCommentListResponse`, define bulk/purge schemas in `apps/api/src/models.py`, and add configurable retention/auto-archive settings (`COMMENT_ARCHIVE_AFTER_DAYS`, `COMMENT_TRASH_RETENTION_DAYS`) in `apps/api/src/config.py`, `apps/api/wrangler.jsonc`, and `apps/api/.dev.vars.example`.

**Rationale**
Establishes the data model, API contracts, and retention configuration (`spec.md` FR-1, FR-5, FR-6) before creating the migration and service logic.

**Technical Instructions**
1. In `apps/api/src/models.py`:
   - Add `CommentDeletedBy = Literal["visitor", "admin"]` and `CommentBulkAction = Literal["approve", "archive", "trash", "restore", "permanent_delete"]`.
   - On `PostComment` (after `edited_at`), add:
     ```python
     archived_at: Optional[datetime] = Field(default=None, index=True)
     deleted_at: Optional[datetime] = Field(default=None, index=True)
     deleted_by: Optional[str] = Field(default=None, max_length=16)
     ```
   - On `AdminCommentRead`, add:
     ```python
     post_comment_count: int = 0
     archived_at: Optional[datetime] = None
     deleted_at: Optional[datetime] = None
     deleted_by: Optional[CommentDeletedBy] = None
     ```
   - On `AdminCommentListResponse`, add:
     ```python
     archived_count: int = 0
     trash_count: int = 0
     ```
   - Add schemas:
     ```python
     class AffectedPostCommentCount(SQLModel):
         """Updated approved comment_count for a post after a comment mutation."""

         post_id: int
         post_slug: str
         comment_count: int


     class BulkCommentActionRequest(SQLModel):
         """Payload for applying a moderation/lifecycle action to multiple comments."""

         ids: list[int] = Field(min_length=1, max_length=100)
         action: CommentBulkAction


     class BulkCommentActionResponse(SQLModel):
         """Result summary for a bulk comment action."""

         updated_count: int
         affected_posts: list[AffectedPostCommentCount]


     class TrashPurgeResponse(SQLModel):
         """Result summary for emptying comment trash."""

         deleted_count: int
     ```
2. In `apps/api/src/comments.py`:
   - Update `to_admin_comment_read` to accept optional `post_comment_count: int = 0` and pass through `archived_at`, `deleted_at`, and `deleted_by`.
3. In `apps/api/src/config.py`:
   - Update `_read_int_env(env: Any, key: str, default: int, *, min_value: int = 1) -> int` so `parsed >= min_value` is accepted (allowing `0` to disable auto-archive/auto-purge).
   - Add `comment_archive_after_days: int` (from `COMMENT_ARCHIVE_AFTER_DAYS`, default `90`, `min_value=0`) and `comment_trash_retention_days: int` (from `COMMENT_TRASH_RETENTION_DAYS`, default `30`, `min_value=0`) to `Settings` and `get_settings()`.
4. Document `COMMENT_ARCHIVE_AFTER_DAYS` (`"90"`) and `COMMENT_TRASH_RETENTION_DAYS` (`"30"`) in `apps/api/wrangler.jsonc` (`vars`) and `apps/api/.dev.vars.example`.

**Files Touched**
- Modified: `apps/api/src/models.py`
- Modified: `apps/api/src/comments.py`
- Modified: `apps/api/src/config.py`
- Modified: `apps/api/wrangler.jsonc`
- Modified: `apps/api/.dev.vars.example`

**Verification Strategy**
```bash
cd apps/api && uv run pytest -q
```
All 44 existing tests pass and `_read_int_env` accepts `0` for the new retention settings.

**Prepared Git Commit**
```text
feat(api): add comment lifecycle fields, bulk schemas, and retention config

- Add archived_at, deleted_at, and deleted_by columns to PostComment
- Extend AdminCommentRead/AdminCommentListResponse and add bulk/trash-purge schemas
- Add COMMENT_ARCHIVE_AFTER_DAYS (90) and COMMENT_TRASH_RETENTION_DAYS (30) to Settings and configs
- Verified: cd apps/api && uv run pytest -q
```
