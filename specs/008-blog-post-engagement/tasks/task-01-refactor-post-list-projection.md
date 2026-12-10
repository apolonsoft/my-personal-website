### Task 01: Refactor — derive post list projection from `PostRead`

- [x] Completed

**Description**
`list_posts` (`include_content=false` branch) in `apps/api/src/routers/posts.py` hand-lists every `PostRead` field twice: once in `select(Post.id, …)` and again in `PostRead(id=row.id, …)`. Task 02 adds three counter fields; without this refactor both lists must be edited and can silently drift. Scope: **zero functional change** — same SQL columns, same response.

**Rationale**
Preparatory refactor required by `single-file-tasks.md`: removes duplication in the exact code the feature touches, so later tasks change only `models.py`.

**Technical Instructions**
1. Add a module-level constant below the cache-control constants:
   ```python
   _LIST_FIELDS: tuple[str, ...] = tuple(
       name for name in PostRead.model_fields if name != "content"
   )
   ```
2. In the `include_content=false` branch replace the explicit column list with
   `select(*(getattr(Post, name) for name in _LIST_FIELDS))`.
3. Replace the hand-built `PostRead(...)` with
   `PostRead(content="", **{name: getattr(row, name) for name in _LIST_FIELDS})`.
4. Leave the filtering, ordering, offset/limit and cache headers untouched.

**Files Touched**
- Modified: `apps/api/src/routers/posts.py`

**Verification Strategy**
```bash
cd apps/api && uv run pytest -q
```
All existing tests (19) pass unchanged; `tests/test_posts.py` already covers `include_content=false`.

**Prepared Git Commit**
```text
refactor(api): derive post list projection from PostRead fields

- Replace duplicated column list and PostRead construction in list_posts
  (include_content=false) with a single _LIST_FIELDS tuple derived from
  PostRead.model_fields
- No functional change: same selected columns and response shape
- Verified: cd apps/api && uv run pytest -q
```
