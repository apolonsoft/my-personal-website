### Task 04: Wire `comments_enabled` & comment cleanup in posts router

- [x] Completed

**Description**
Update `apps/api/src/routers/posts.py` so `create_post` persists `payload.comments_enabled`, `update_post` supports toggling `comments_enabled`, and `delete_post` deletes associated `PostComment` rows before deleting the `Post` row.

**Rationale**
D1 enforces foreign keys, so deleting a post with comments would otherwise fail with a constraint error (`spec.md` FR-9). Also ensures admins can configure `comments_enabled` on create and update.

**Technical Instructions**
1. In `apps/api/src/routers/posts.py`:
   - Import `PostComment` from `models`.
   - In `create_post`, pass `comments_enabled=payload.comments_enabled` when constructing `Post(...)`.
   - Confirm `update_post` already iterates `updates = payload.model_dump(exclude_unset=True)` and applies `setattr(post, field, value)`, which handles `comments_enabled`.
   - In `delete_post`, add `session.execute(delete(PostComment).where(PostComment.post_id == post.id))` alongside the `PostView` and `PostVote` deletions before `session.delete(post)`.
2. In `apps/api/tests/test_posts.py`:
   - Add tests verifying:
     - Creating a post with `comments_enabled=False` persists and returns `comments_enabled is False`.
     - Updating a post via `PATCH /api/posts/{slug}` toggles `comments_enabled`.
     - Deleting a post that has `PostComment` rows removes the post and its comments cleanly (`204`).

**Files Touched**
- Modified: `apps/api/src/routers/posts.py`
- Modified: `apps/api/tests/test_posts.py`

**Verification Strategy**
```bash
cd apps/api && uv run pytest -q
```
All existing and new tests in `tests/test_posts.py` pass.

**Prepared Git Commit**
```text
feat(api): support comments_enabled and comment cleanup in posts router

- Persist comments_enabled on post creation in create_post
- Delete PostComment rows before deleting a Post in delete_post
- Add tests for comments_enabled create/patch and post deletion with comments
- Verified: cd apps/api && uv run pytest -q
```
