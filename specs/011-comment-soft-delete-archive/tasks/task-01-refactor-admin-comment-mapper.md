### Task 01: Refactor — extract shared `to_admin_comment_read` mapper

- [x] Completed

**Description**
Both `list_admin_comments` in `apps/api/src/comments.py` and `admin_approve_comment` in `apps/api/src/routers/comments.py` manually construct `AdminCommentRead(...)` field by field. Extract a shared `to_admin_comment_read(comment: PostComment, post_slug: str, post_title: str) -> AdminCommentRead` helper in `apps/api/src/comments.py` and reuse it in both places with zero functional changes.

**Rationale**
Preparatory refactor required by `single-file-tasks.md`: prevents duplicating the `AdminCommentRead` constructor four times once new lifecycle fields (`archived_at`, `deleted_at`, `deleted_by`, `post_comment_count`) and endpoints (`archive`, `restore`) are added.

**Technical Instructions**
1. In `apps/api/src/comments.py`:
   - Add `to_admin_comment_read(comment: PostComment, post_slug: str, post_title: str) -> AdminCommentRead` right below `to_comment_read`.
   - Replace the inline `AdminCommentRead(...)` literal inside `list_admin_comments` with `to_admin_comment_read(comment, post_slug, post_title)`.
2. In `apps/api/src/routers/comments.py`:
   - Import `to_admin_comment_read` from `comments`.
   - In `admin_approve_comment`, replace the inline `AdminCommentRead(...)` literal with `return to_admin_comment_read(approved, post.slug, post.title)`.
3. Verify zero behavior change by running the existing API test suite.

**Files Touched**
- Modified: `apps/api/src/comments.py`
- Modified: `apps/api/src/routers/comments.py`

**Verification Strategy**
```bash
cd apps/api && uv run pytest -q
```
All existing 44 tests pass unchanged.

**Prepared Git Commit**
```text
refactor(api): extract shared to_admin_comment_read mapper

- Add to_admin_comment_read helper in apps/api/src/comments.py
- Reuse helper in list_admin_comments and admin_approve_comment
- Zero functional change
- Verified: cd apps/api && uv run pytest -q
```
