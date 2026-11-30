### Task 02: Lesson 02 — Python Basics & `uv` Setup

- [ ] Pending

#### Full Description
Branch from `lesson/01-monorepo-basics` into `lesson/02-python-and-uv` and teach an absolute beginner what Python, virtual environments, `uv`, and `pyproject.toml` are, creating the `apps/api` Python project skeleton.

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-02-python-and-uv` on branch `lesson/02-python-and-uv` from `lesson/01-monorepo-basics`.
2. Add `apps/api/pyproject.toml`, `apps/api/src/__init__.py`, and `apps/api/src/hello.py`.
3. Write `LESSON.md` and `lessons/02-python-and-uv.md` (≤ 750 words, with a 1-minute "Try It" check running `hello.py`).
4. Commit all files on `lesson/02-python-and-uv`.

#### Files Touched
- `../my-personal-website-lessons/lesson-02-python-and-uv/apps/api/pyproject.toml` (Created)
- `../my-personal-website-lessons/lesson-02-python-and-uv/apps/api/src/__init__.py` (Created)
- `../my-personal-website-lessons/lesson-02-python-and-uv/apps/api/src/hello.py` (Created)
- `../my-personal-website-lessons/lesson-02-python-and-uv/LESSON.md` (Modified)
- `../my-personal-website-lessons/lesson-02-python-and-uv/lessons/02-python-and-uv.md` (Created)

#### Verification Strategy
```bash
git worktree list && wc -w ../my-personal-website-lessons/lesson-02-python-and-uv/LESSON.md && python3 ../my-personal-website-lessons/lesson-02-python-and-uv/apps/api/src/hello.py
```

#### Prepared Git Commit
```text
docs(lesson-02): add Python basics and uv setup lesson worktree

- Add apps/api/pyproject.toml and beginner hello.py script
- Write <= 5-minute Lesson 02 guide explaining Python, venvs, and uv
- Verified worktree, word count <= 750, and hello.py execution
```
