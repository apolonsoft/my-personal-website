### Task 03: Migration `0004_post_comments` (Alembic + D1 SQL)

- [x] Completed

**Description**
Create Alembic revision `0004_post_comments` revising `0003_post_engagement` and export the corresponding Cloudflare D1 SQL migration file `0004_post_comments.sql`.

**Rationale**
Keeps local SQLite/Alembic and Cloudflare D1 schemas synchronized (`spec.md` Current State & Edge Cases: existing posts receive `comment_count = 0` and `comments_enabled = 1`).

**Technical Instructions**
1. Create `apps/api/alembic/versions/0004_post_comments.py`:
   - `revision = "0004_post_comments"`
   - `down_revision = "0003_post_engagement"`
   - `upgrade()`:
     - Add `comment_count` (`sa.Integer(), nullable=False, server_default="0"`) and `comments_enabled` (`sa.Boolean(), nullable=False, server_default="1"`) to `posts`.
     - Create `post_comments` table with columns `id`, `post_id` (FK `posts.id`), `visitor_hash` (`VARCHAR(64)`, nullable), `author_name` (`VARCHAR(80)`), `body` (`VARCHAR(2000)`), `is_author` (`Boolean`, `server_default="0"`), `status` (`VARCHAR(16)`, `server_default="'pending'"`), `created_at` (`DateTime`), `updated_at` (`DateTime`), `edited_at` (`DateTime`, nullable).
     - Create indexes: `ix_post_comments_post_id`, `ix_post_comments_visitor_hash`, `ix_post_comments_status`, `ix_post_comments_created_at`.
   - `downgrade()`:
     - Drop the 4 indexes and `post_comments`, then `batch_alter_table("posts")` dropping `comments_enabled` and `comment_count`.
2. Export D1 SQL using the existing script:
   ```bash
   cd apps/api && uv run python scripts/export_d1_migration.py --revision 0003_post_engagement:0004_post_comments --output migrations_d1/0004_post_comments.sql
   ```
3. Inspect the generated `apps/api/migrations_d1/0004_post_comments.sql` to ensure it contains only D1-compatible `ALTER TABLE`, `CREATE TABLE`, and `CREATE INDEX` statements (no `BEGIN`/`COMMIT` or `alembic_version`).

**Files Touched**
- Created: `apps/api/alembic/versions/0004_post_comments.py`
- Created: `apps/api/migrations_d1/0004_post_comments.sql`

**Verification Strategy**
```bash
cd apps/api && DATABASE_URL=sqlite:///./tmp_mig_check.db uv run alembic upgrade head && rm -f tmp_mig_check.db && uv run pytest -q
```
And from worktree root:
```bash
npm run db:migrate:local
```
Both Alembic upgrade and local D1 migration apply cleanly with exit code `0`, and `pytest` passes.

**Prepared Git Commit**
```text
feat(api): add 0004_post_comments Alembic and D1 migration

- Add Alembic revision 0004_post_comments adding comment_count/comments_enabled to posts and creating post_comments
- Export D1-compatible SQL to apps/api/migrations_d1/0004_post_comments.sql
- Verified: alembic upgrade head, npm run db:migrate:local, and uv run pytest -q
```
