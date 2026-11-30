### Task 02: Lesson 02 — Python Basics & `uv` Setup

- [x] Completed

#### Full Description
Create the `lesson/02-python-and-uv` worktree branched from `main` and add `lessons/02-python-and-uv.md` teaching an absolute beginner what Python, virtual environments, `uv`, and `apps/api/pyproject.toml` are in ≤ 5 minutes.

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-02-python-and-uv` on branch `lesson/02-python-and-uv` from `main`.
2. Write `lessons/02-python-and-uv.md` (≤ 750 words, with a 1-minute "Try It Yourself" check running Python via `uv run`).
3. Commit `lessons/02-python-and-uv.md` on `lesson/02-python-and-uv`.

#### Files Touched
- `../my-personal-website-lessons/lesson-02-python-and-uv/lessons/02-python-and-uv.md` (Created)

#### Verification Strategy
```bash
git worktree list && wc -w ../my-personal-website-lessons/lesson-02-python-and-uv/lessons/02-python-and-uv.md && git diff --stat main...lesson/02-python-and-uv
```

#### Prepared Git Commit
```text
docs(lesson-02): add Python basics and uv setup lesson

- Write <= 5-minute Lesson 02 guide explaining Python, venvs, uv, and pyproject.toml
- Branch lesson/02-python-and-uv from main for clean PR merging
- Verified worktree, PR diff vs main, and word count <= 750
```
