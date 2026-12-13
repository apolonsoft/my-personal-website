### Task 03: Migration `0005_comment_soft_delete_archive` (Alembic + D1 SQL)

- [x] Completed

**Description**
Create Alembic revision `0005_comment_soft_delete_archive` revising `0004_post_comments` and export the corresponding D1 SQL migration `apps/api/migrations_d1/0005_comment_soft_delete_archive.sql`.

**Rationale**
Keeps Alembic/SQLite and Cloudflare D1 schemas synchronized (`spec.md` FR-1).

**Technical Instructions**
1. Create `apps/api/alembic/versions/0005_comment_soft_delete_archive.py`:
   - `revision = "0005_comment_soft_delete_archive"`
   - `down_revision = "0004_post_comments"`
   - `upgrade()`:
     - Add `archived_at` (`sa.DateTime(), nullable=True`), `deleted_at` (`sa.DateTime(), nullable=True`), and `deleted_by` (`sqlmodel.sql.sqltypes.AutoString(length=16), nullable=True`) to `post_comments`.
     - Create indexes `ix_post_comments_archived_at` and `ix_post_comments_deleted_at` on `post_comments`.
   - `downgrade()`:
     - Drop `ix_post_comments_deleted_at` and `ix_post_comments_archived_at`, then drop `deleted_by`, `deleted_at`, and `archived_at` via `batch_alter_table("post_comments")`.
2. Export D1 SQL using the existing export script:
   ```bash
   cd apps/api && uv run python scripts/export_d1_migration.py --revision 0004_post_comments:0005_comment_soft_delete_archive --output migrations_d1/0005_comment_soft_delete_archive.sql
   ```
3. Verify the generated SQL file contains only clean D1 `ALTER TABLE` and `CREATE INDEX` statements.

**Files Touched**
- Created: `apps/api/alembic/versions/0005_comment_soft_delete_archive.py`
- Created: `apps/api/migrations_d1/0005_comment_soft_delete_archive.sql`

**Verification Strategy**
```bash
cd apps/api && DATABASE_URL=sqlite:///./tmp_mig_0005.db uv run alembic upgrade head && rm -f tmp_mig_0005.db && uv run pytest -q
```
And from worktree root:
```bash
npm run db:migrate:local
```
Alembic upgrade, local D1 migration, and `pytest` succeed with exit code `0`.

**Prepared Git Commit**
```text
feat(api): add 0005_comment_soft_delete_archive Alembic and D1 migration

- Add archived_at, deleted_at, and deleted_by columns plus indexes to post_comments
- Export D1-compatible SQL to apps/api/migrations_d1/0005_comment_soft_delete_archive.sql
- Verified: alembic upgrade head, npm run db:migrate:local, and uv run pytest -q
```
