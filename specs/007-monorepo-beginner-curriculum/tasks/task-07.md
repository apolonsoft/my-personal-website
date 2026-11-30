### Task 07: Lesson 07 — Building Blog CRUD Endpoints

- [ ] Pending

#### Full Description
Branch from `lesson/06-database-migrations` into `lesson/07-blog-crud-endpoints` and teach REST CRUD (`GET`, `POST`, `PATCH`, `DELETE`), URL slugs, HTTP status codes, and API testing with `httpx` + `pytest`.

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-07-blog-crud-endpoints` from `lesson/06-database-migrations`.
2. Add `apps/api/src/routers/posts.py`, register it in `apps/api/src/main.py`, and add `apps/api/tests/test_posts.py`.
3. Write `LESSON.md` and `lessons/07-blog-crud-endpoints.md` (≤ 750 words), verify with `pytest`, and commit.

#### Files Touched
- `../my-personal-website-lessons/lesson-07-blog-crud-endpoints/apps/api/src/routers/posts.py` (Created)
- `../my-personal-website-lessons/lesson-07-blog-crud-endpoints/apps/api/src/main.py` (Modified)
- `../my-personal-website-lessons/lesson-07-blog-crud-endpoints/apps/api/tests/test_posts.py` (Created)
- `../my-personal-website-lessons/lesson-07-blog-crud-endpoints/LESSON.md` (Modified)
- `../my-personal-website-lessons/lesson-07-blog-crud-endpoints/lessons/07-blog-crud-endpoints.md` (Created)

#### Verification Strategy
```bash
wc -w ../my-personal-website-lessons/lesson-07-blog-crud-endpoints/LESSON.md && cd ../my-personal-website-lessons/lesson-07-blog-crud-endpoints/apps/api && uv run pytest -v
```

#### Prepared Git Commit
```text
docs(lesson-07): add blog CRUD endpoints lesson worktree

- Add /api/posts CRUD router and pytest integration tests
- Write <= 5-minute Lesson 07 guide explaining REST verbs and status codes
- Verified pytest passes and word count <= 750
```
