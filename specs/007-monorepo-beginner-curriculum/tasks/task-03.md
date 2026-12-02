### Task 03: Lesson 03 — Your First FastAPI Endpoint

- [x] Completed

#### Full Description
Create the `lesson/03-first-fastapi-endpoint` worktree branched from `main` and add `lessons/03-first-fastapi-endpoint.md` teaching HTTP APIs, `GET` requests, JSON responses, FastAPI routers (`/api/health`), and automated testing with `pytest` in ≤ 5 minutes.

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-03-first-fastapi-endpoint` on branch `lesson/03-first-fastapi-endpoint` from `main`.
2. Write `lessons/03-first-fastapi-endpoint.md` (≤ 750 words, with a 1-minute "Try It Yourself" check running `uv run pytest tests/test_health.py -v`).
3. Commit `lessons/03-first-fastapi-endpoint.md` on `lesson/03-first-fastapi-endpoint`.

#### Files Touched
- `../my-personal-website-lessons/lesson-03-first-fastapi-endpoint/lessons/03-first-fastapi-endpoint.md` (Created)

#### Verification Strategy
```bash
git worktree list && wc -w ../my-personal-website-lessons/lesson-03-first-fastapi-endpoint/lessons/03-first-fastapi-endpoint.md && git diff --stat main...lesson/03-first-fastapi-endpoint && cd ../my-personal-website-lessons/lesson-03-first-fastapi-endpoint/apps/api && uv run pytest tests/test_health.py -v
```

#### Prepared Git Commit
```text
docs(lesson-03): add first FastAPI endpoint and pytest lesson

- Write <= 5-minute Lesson 03 guide on HTTP GET, JSON, FastAPI routers, and pytest
- Branch lesson/03-first-fastapi-endpoint from main for clean PR merging
- Verified worktree, PR diff vs main, word count <= 750, and pytest health test
```
