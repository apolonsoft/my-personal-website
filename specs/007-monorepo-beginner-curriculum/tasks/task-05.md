### Task 05: Lesson 05 — Databases with SQLModel & Cloudflare D1

- [ ] Pending

#### Full Description
Branch from `lesson/04-cloudflare-python-workers` into `lesson/05-sqlmodel-and-d1-database` and teach relational databases, Cloudflare D1 (SQLite at the edge), and defining the `Post` table with SQLModel.

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-05-sqlmodel-and-d1-database` from `lesson/04-cloudflare-python-workers`.
2. Add `apps/api/src/models.py` (`Post` model), `apps/api/src/database.py`, `apps/api/src/config.py`, and add the `d1_databases` binding in `apps/api/wrangler.jsonc`.
3. Add a unit test verifying `Post` creation in an in-memory SQLite DB.
4. Write `LESSON.md` and `lessons/05-sqlmodel-and-d1-database.md` (≤ 750 words), verify with `pytest`, and commit.

#### Files Touched
- `../my-personal-website-lessons/lesson-05-sqlmodel-and-d1-database/apps/api/src/models.py` (Created)
- `../my-personal-website-lessons/lesson-05-sqlmodel-and-d1-database/apps/api/src/database.py` (Created)
- `../my-personal-website-lessons/lesson-05-sqlmodel-and-d1-database/apps/api/src/config.py` (Created)
- `../my-personal-website-lessons/lesson-05-sqlmodel-and-d1-database/apps/api/wrangler.jsonc` (Modified)
- `../my-personal-website-lessons/lesson-05-sqlmodel-and-d1-database/apps/api/tests/test_models.py` (Created)
- `../my-personal-website-lessons/lesson-05-sqlmodel-and-d1-database/LESSON.md` (Modified)
- `../my-personal-website-lessons/lesson-05-sqlmodel-and-d1-database/lessons/05-sqlmodel-and-d1-database.md` (Created)

#### Verification Strategy
```bash
wc -w ../my-personal-website-lessons/lesson-05-sqlmodel-and-d1-database/LESSON.md && cd ../my-personal-website-lessons/lesson-05-sqlmodel-and-d1-database/apps/api && uv run pytest -v
```

#### Prepared Git Commit
```text
docs(lesson-05): add SQLModel and Cloudflare D1 lesson worktree

- Add Post SQLModel, database engine helper, and D1 binding in wrangler.jsonc
- Write <= 5-minute Lesson 05 guide explaining relational databases and D1
- Verified pytest passes and word count <= 750
```
