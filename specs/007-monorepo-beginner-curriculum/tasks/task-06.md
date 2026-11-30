### Task 06: Lesson 06 — Database Migrations (Alembic to D1)

- [ ] Pending

#### Full Description
Branch from `lesson/05-sqlmodel-and-d1-database` into `lesson/06-database-migrations` and teach why database migrations exist, how Alembic tracks schema changes, and how SQL migrations are applied to Cloudflare D1.

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-06-database-migrations` from `lesson/05-sqlmodel-and-d1-database`.
2. Add `apps/api/alembic.ini`, `apps/api/alembic/env.py`, and `apps/api/migrations_d1/0001_initial_schema.sql`.
3. Write `LESSON.md` and `lessons/06-database-migrations.md` (≤ 750 words), verify SQL syntax and `pytest`, and commit.

#### Files Touched
- `../my-personal-website-lessons/lesson-06-database-migrations/apps/api/alembic.ini` (Created)
- `../my-personal-website-lessons/lesson-06-database-migrations/apps/api/alembic/env.py` (Created)
- `../my-personal-website-lessons/lesson-06-database-migrations/apps/api/migrations_d1/0001_initial_schema.sql` (Created)
- `../my-personal-website-lessons/lesson-06-database-migrations/LESSON.md` (Modified)
- `../my-personal-website-lessons/lesson-06-database-migrations/lessons/06-database-migrations.md` (Created)

#### Verification Strategy
```bash
wc -w ../my-personal-website-lessons/lesson-06-database-migrations/LESSON.md && cd ../my-personal-website-lessons/lesson-06-database-migrations/apps/api && uv run pytest -v
```

#### Prepared Git Commit
```text
docs(lesson-06): add database migrations (Alembic to D1) lesson worktree

- Add alembic.ini, alembic/env.py, and 0001_initial_schema.sql
- Write <= 5-minute Lesson 06 guide explaining schema migrations
- Verified pytest passes and word count <= 750
```
