### Task 03: Lesson 03 — Your First FastAPI Endpoint

- [ ] Pending

#### Full Description
Branch from `lesson/02-python-and-uv` into `lesson/03-first-fastapi-endpoint` and teach HTTP APIs, `GET` requests, JSON responses, FastAPI routers, and automated testing with `pytest`.

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-03-first-fastapi-endpoint` on branch `lesson/03-first-fastapi-endpoint` from `lesson/02-python-and-uv`.
2. Add `apps/api/src/main.py`, `apps/api/src/routers/__init__.py`, `apps/api/src/routers/health.py`, and `apps/api/tests/test_health.py`.
3. Write `LESSON.md` and `lessons/03-first-fastapi-endpoint.md` (≤ 750 words).
4. Run `pytest` to verify the `/api/health` endpoint passes, then commit.

#### Files Touched
- `../my-personal-website-lessons/lesson-03-first-fastapi-endpoint/apps/api/src/main.py` (Created)
- `../my-personal-website-lessons/lesson-03-first-fastapi-endpoint/apps/api/src/routers/__init__.py` (Created)
- `../my-personal-website-lessons/lesson-03-first-fastapi-endpoint/apps/api/src/routers/health.py` (Created)
- `../my-personal-website-lessons/lesson-03-first-fastapi-endpoint/apps/api/tests/test_health.py` (Created)
- `../my-personal-website-lessons/lesson-03-first-fastapi-endpoint/LESSON.md` (Modified)
- `../my-personal-website-lessons/lesson-03-first-fastapi-endpoint/lessons/03-first-fastapi-endpoint.md` (Created)

#### Verification Strategy
```bash
wc -w ../my-personal-website-lessons/lesson-03-first-fastapi-endpoint/LESSON.md && cd ../my-personal-website-lessons/lesson-03-first-fastapi-endpoint/apps/api && uv run pytest -v
```

#### Prepared Git Commit
```text
docs(lesson-03): add first FastAPI endpoint and pytest lesson worktree

- Add FastAPI app, /api/health router, and pytest health test
- Write <= 5-minute Lesson 03 guide on HTTP APIs, JSON, and FastAPI
- Verified pytest passes and word count <= 750
```
