### Task 03: Migration `0003_post_engagement` (Alembic + D1 SQL)

- [x] Completed

**Description**
Create the Alembic revision for Task 02's schema and export it to a Wrangler D1 migration.

**Rationale**
Production D1 and local dev apply `migrations_d1/*.sql`; Alembic stays the authoring source (same flow as `0001`/`0002`).

**Technical Instructions**
1. Create `apps/api/alembic/versions/0003_post_engagement.py` (`revision="0003_post_engagement"`, `down_revision="0002_auth_and_profile"`), mirroring `0002`'s style:
   - `upgrade()`:
     - `op.add_column("posts", sa.Column(name, sa.Integer(), nullable=False, server_default="0"))` for `view_count`, `like_count`, `dislike_count` (plain `add_column`, **not** `batch_alter_table`, so D1 gets a simple `ALTER TABLE ADD COLUMN`).
     - `op.create_table("post_views", …)` with columns from Task 02, `sa.ForeignKeyConstraint(["post_id"], ["posts.id"])`, `sa.UniqueConstraint("post_id", "visitor_hash", "view_date", name="uq_post_views_visitor_day")`; `op.create_index("ix_post_views_post_id", "post_views", ["post_id"])`.
     - Same for `post_votes` with `uq_post_votes_visitor` and `ix_post_votes_post_id`.
   - `downgrade()`: drop indexes/tables in reverse; drop the three columns with `op.batch_alter_table("posts")` (SQLite-safe; downgrade is not exported to D1).
2. Export D1 SQL:
   ```bash
   cd apps/api && uv run python scripts/export_d1_migration.py --revision 0003_post_engagement --output migrations_d1/0003_post_engagement.sql
   ```
   Open the file and confirm it contains only `ALTER TABLE posts ADD COLUMN …`, `CREATE TABLE`, `CREATE INDEX` — no `BEGIN`/`COMMIT`/`alembic_version`. If the script's `--revision` semantics emit the full history, use the range form it supports (check `--help`) so only `0002→0003` is exported.

**Files Touched**
- Created: `apps/api/alembic/versions/0003_post_engagement.py`
- Created: `apps/api/migrations_d1/0003_post_engagement.sql` (generated)

**Verification Strategy**
```bash
cd apps/api && rm -f local.db && uv run alembic upgrade head && uv run alembic downgrade 0002_auth_and_profile && uv run alembic upgrade head
cd ../.. && npm run db:migrate:local
cd apps/api && uv run pytest -q
```
`alembic.ini` points at `sqlite:///./local.db` (a throwaway file in the worktree, gitignored). Upgrade → downgrade → upgrade must all succeed; `npm run db:migrate:local` must report `0003_post_engagement.sql` applied.

**Prepared Git Commit**
```text
feat(api): add 0003_post_engagement migration

- Alembic revision adding post counters and post_views/post_votes tables
  with unique dedupe constraints and post_id indexes
- Exported D1-compatible SQL to migrations_d1/0003_post_engagement.sql
- Verified: alembic upgrade head on fresh SQLite, npm run db:migrate:local,
  uv run pytest -q
```
