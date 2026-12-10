### Task 06: Delete engagement rows with their post

- [x] Completed

**Description**
Make `delete_post` remove the post's `post_views` and `post_votes` rows before deleting the post.

**Rationale**
D1 enforces foreign keys; without this, deleting a post that has any views/votes fails (spec FR-4).

**Technical Instructions**
1. Write a failing test in `apps/api/tests/test_posts.py`: create a post, insert a `PostView` and `PostVote` for it via the `session` fixture (or via the engagement endpoints), enable FK enforcement for the test connection (`session.exec(text("PRAGMA foreign_keys=ON"))` on the shared StaticPool engine) so SQLite behaves like D1, then `DELETE /api/posts/{slug}` with admin token → 204; assert no `PostView`/`PostVote` rows remain for that post id.
2. In `apps/api/src/routers/posts.py` import `delete` from `sqlmodel` (or `sqlalchemy`) and `PostView`, `PostVote` from `models`; in `delete_post`, before `session.delete(post)`:
   ```python
   session.execute(delete(PostView).where(PostView.post_id == post.id))
   session.execute(delete(PostVote).where(PostVote.post_id == post.id))
   ```

**Files Touched**
- Modified: `apps/api/src/routers/posts.py`
- Modified: `apps/api/tests/test_posts.py`

**Verification Strategy**
```bash
cd apps/api && uv run pytest -q
```

**Prepared Git Commit**
```text
fix(api): remove engagement rows when deleting a post

- delete_post deletes post_views and post_votes for the post before the
  post itself, satisfying D1 foreign key enforcement
- Test deletes a post with views and votes under PRAGMA foreign_keys=ON
- Verified: cd apps/api && uv run pytest -q
```
