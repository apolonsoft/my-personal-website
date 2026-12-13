# Implementation Plan: Comment Soft Delete & Archive

Spec: [spec.md](./spec.md) · Tasks: [tasks/index.md](./tasks/index.md)
Worktree: `/home/ahmad/projects/my-personal-website-comment-soft-delete-archive` · Branch: `feat/comment-soft-delete-archive`

## Architecture & Data Flow

```mermaid
stateDiagram-v2
    [*] --> Pending: "Guest comment created"
    [*] --> Approved: "Admin author comment created"
    Pending --> Approved: "Admin Approve"
    Approved --> Pending: "Visitor edits body"
    Pending --> Archived: "Admin Archive / 90d auto-archive"
    Approved --> Archived: "Admin Archive / 90d auto-archive"
    Archived --> Pending: "Admin Restore (was pending)"
    Archived --> Approved: "Admin Restore (was approved)"
    Pending --> Trash: "Visitor or Admin soft delete"
    Approved --> Trash: "Visitor or Admin soft delete"
    Archived --> Trash: "Admin soft delete (clears archived_at)"
    Trash --> Pending: "Admin Restore (was pending)"
    Trash --> Approved: "Admin Restore (was approved)"
    Trash --> [*]: "Admin permanent delete / Empty Trash / 30d auto-purge"
```

```mermaid
sequenceDiagram
    participant R as "Reader / Visitor"
    participant AUI as "Admin UI (CommentsModeration)"
    participant BFF as "apps/web BFF (/api/comments/*, /api/cms/comments/*)"
    participant API as "apps/api (/api/posts/*/comments, /api/comments/*)"
    participant D1 as "D1 (post_comments + posts)"

    R->>BFF: "DELETE /api/comments/[slug]/[id] (X-Visitor-Id)"
    BFF->>API: "DELETE /api/posts/{slug}/comments/{id}"
    API->>D1: "Set deleted_at=now, deleted_by='visitor'; recompute active comment_count"
    BFF->>BFF: "purgePublicCache (/blog/, /blog/{slug}/)"
    BFF-->>R: "204 (private, no-store)"

    AUI->>BFF: "POST /api/cms/comments/bulk {ids, action}"
    BFF->>API: "POST /api/comments/bulk (Bearer admin)"
    API->>D1: "Apply lifecycle update + recompute affected posts.comment_count"
    API-->>BFF: "{updated_count, affected_posts}"
    BFF->>BFF: "purgePublicCache (/blog/, affected post slugs)"
    BFF-->>AUI: "200 (private, no-store)"
```

- **Orthogonal lifecycle flags:** `status` (`"pending"` | `"approved"`) stays purely the moderation status. `archived_at` and `deleted_at`/`deleted_by` control visibility and retention independently, so restoring from either **Archived** or **Trash** returns the comment to its exact prior moderation state with zero extra status history columns.
- **Active predicate:** A comment is visible to readers and counted in `posts.comment_count` only when `deleted_at IS NULL AND archived_at IS NULL AND status = 'approved'`.
- **Rate-limit preservation:** `check_guest_rate_limit` queries `PostComment` by `visitor_hash` without filtering out trashed or archived rows, preventing delete-and-repost spam bypasses.
- **Lazy retention sweeps:** `archive_stale_comments` (default `90` days) and `purge_expired_trash` (default `30` days) execute deterministically inside list/moderation reads when enabled (`> 0`), avoiding extra Cloudflare Cron Trigger worker infrastructure.

## Data Model (Migration `0005_comment_soft_delete_archive`)

| Column on `post_comments` | Definition | Purpose |
| --- | --- | --- |
| `archived_at` | `DATETIME NULL` (indexed) | Timestamp when manually or automatically archived; `NULL` when active or trashed. |
| `deleted_at` | `DATETIME NULL` (indexed) | Soft-delete timestamp (Trash); `NULL` when active or archived. |
| `deleted_by` | `VARCHAR(16) NULL` | Origin of soft delete (`"visitor"` \| `"admin"`); `NULL` when not trashed. |

- **Counter invariant:**
  ```sql
  UPDATE posts
  SET comment_count = (
      SELECT COUNT(id) FROM post_comments
      WHERE post_id = :post_id
        AND status = 'approved'
        AND archived_at IS NULL
        AND deleted_at IS NULL
  )
  WHERE id = :post_id;
  ```
- **Parent post delete:** `delete_post` in `apps/api/src/routers/posts.py` already deletes all `PostComment` rows for `post.id` unconditionally, which continues to clean up active, archived, and trashed rows before deleting the post.

## Configuration (`apps/api`)
- `apps/api/src/config.py`: add `min_value: int = 1` to `_read_int_env` and expose:
  - `comment_archive_after_days: int` (`COMMENT_ARCHIVE_AFTER_DAYS`, default `90`, `min_value=0`)
  - `comment_trash_retention_days: int` (`COMMENT_TRASH_RETENTION_DAYS`, default `30`, `min_value=0`)
- Document defaults in `apps/api/wrangler.jsonc` (`vars`) and `apps/api/.dev.vars.example`.

## API Design (`apps/api`)

### Service (`apps/api/src/comments.py`)
- Shared active filter helper `_active_comment_clauses()` (`PostComment.deleted_at.is_(None)`, `PostComment.archived_at.is_(None)`) and `to_admin_comment_read(comment, post_slug, post_title)`.
- `recompute_comment_count(session, post_id)`: filters `status == "approved"`, `deleted_at.is_(None)`, `archived_at.is_(None)`.
- `list_public_comments(...)`: adds `_active_comment_clauses()` to both `my_pending` and `items` queries.
- `soft_delete_comment(session, comment, deleted_by)`: sets `deleted_at = now`, `deleted_by = deleted_by`, `archived_at = None`, `updated_at = now`, flushes, recomputes `comment_count`, commits, refreshes.
- `archive_comment(session, comment)`: rejects trashed comments (`409`); if not already archived, sets `archived_at = now`, `updated_at = now`, flushes, recomputes `comment_count`, commits, refreshes.
- `restore_comment(session, comment)`: clears `deleted_at`, `deleted_by`, `archived_at`, sets `updated_at = now`, flushes, recomputes `comment_count`, commits, refreshes.
- `permanently_delete_comment(session, comment)`: rejects non-trashed comments (`400` `"Only trashed comments can be permanently deleted."`); deletes row from D1 and commits.
- `empty_trash(session)`: deletes all `PostComment` rows where `deleted_at IS NOT NULL`, commits, returns deleted count.
- `apply_bulk_comment_action(session, comment_ids, action)`: validates non-empty IDs (`<= 100`), loads matching rows + `Post` slugs, applies valid transitions (`approve`, `archive`, `trash`, `restore`, `permanent_delete`) in one transaction, recomputes `comment_count` for affected posts, commits, and returns `BulkCommentActionResponse`.
- `archive_stale_comments(session, now, archive_after_days)`: if `> 0`, archives active comments where `created_at <= cutoff`, recomputes affected posts' `comment_count`, commits.
- `purge_expired_trash(session, now, retention_days)`: if `> 0`, deletes trashed comments where `deleted_at <= cutoff`, commits.

### Router (`apps/api/src/routers/comments.py`)
All responses return `Cache-Control: private, no-store`. Static paths `/api/comments/bulk` and `/api/comments/trash` are registered before `/api/comments/{comment_id}` routes.

| Method & Path | Auth | Behavior |
| --- | --- | --- |
| `GET /api/posts/{slug}/comments` | Public (`X-Visitor-Id`, optional `Authorization`) | Runs `archive_stale_comments` (refreshes `post`), returns active approved + `my_pending`. |
| `PATCH /api/posts/{slug}/comments/{comment_id}` | `X-Visitor-Id` | Returns `404` if trashed or archived; otherwise edits and demotes approved to `pending`. |
| `DELETE /api/posts/{slug}/comments/{comment_id}` | `X-Visitor-Id` | Returns `404` if already trashed or archived; otherwise soft-deletes (`deleted_by="visitor"`). |
| `GET /api/comments` | `require_admin` | Runs `archive_stale_comments` + `purge_expired_trash`; supports `status=pending\|approved\|archived\|trash\|all`; returns `pending_count`, `archived_count`, `trash_count`. |
| `POST /api/comments/bulk` | `require_admin` | Applies `approve \| archive \| trash \| restore \| permanent_delete` to `ids`. |
| `DELETE /api/comments/trash` | `require_admin` | Permanently deletes all trashed comments; returns `{deleted_count}`. |
| `POST /api/comments/{comment_id}/approve` | `require_admin` | `409` if trashed or archived; approves active comment. |
| `POST /api/comments/{comment_id}/archive` | `require_admin` | `409` if trashed; archives comment. |
| `POST /api/comments/{comment_id}/restore` | `require_admin` | Clears `deleted_at`/`deleted_by`/`archived_at`; restores prior `status`. |
| `DELETE /api/comments/{comment_id}` | `require_admin` | Soft-deletes non-trashed comment (`deleted_by="admin"`; `409` if already trashed). |
| `DELETE /api/comments/{comment_id}/permanent` | `require_admin` | Hard-deletes trashed comment (`400` if not in Trash). |

## Frontend & BFF Design (`apps/web`)

| Piece | File | Notes |
| --- | --- | --- |
| API Types | `src/lib/api.ts` | Add `archived_at`, `deleted_at`, `deleted_by` to `ApiAdminComment`; add `archived_count`, `trash_count` to `ApiAdminCommentList`; add `ApiCommentBulkAction`, `ApiCommentBulkResult`, `ApiTrashPurgeResult`. |
| Item BFF route | `src/pages/api/cms/comments/[id].ts` | `POST` supports `?action=approve\|archive\|restore` (default `approve`); `DELETE` supports `?permanent=true` (default soft-delete). Purges public edge cache on success. |
| Bulk BFF route | `src/pages/api/cms/comments/bulk.ts` | `POST` proxies `{ ids, action }` to `/api/comments/bulk`, purges `/blog/` and every `affected_post.post_slug` returned. |
| Trash BFF route | `src/pages/api/cms/comments/trash.ts` | `DELETE` proxies to `/api/comments/trash` with `Cache-Control: private, no-store`. |
| Moderation UI | `src/components/admin/CommentsModeration.tsx` | Adds `Archived` and `Trash` tabs with badge counts, per-row lifecycle actions, **Empty Trash**, multi-select checkboxes, and contextual bulk toolbar. Syncs exact post `comment_count` back to `AdminDashboard`. |
| Dashboard shell | `src/components/admin/AdminDashboard.tsx` | Adds `onPostCountSet(postId, commentCount)` callback so `Posts` tab reflects exact recomputed counts after single or bulk archive/restore/trash/approve actions. |

## Affected Files

**Created:**
- `apps/api/alembic/versions/0005_comment_soft_delete_archive.py`
- `apps/api/migrations_d1/0005_comment_soft_delete_archive.sql`
- `apps/web/src/pages/api/cms/comments/bulk.ts`
- `apps/web/src/pages/api/cms/comments/trash.ts`

**Modified:**
- `apps/api/src/config.py`
- `apps/api/src/models.py`
- `apps/api/src/comments.py`
- `apps/api/src/routers/comments.py`
- `apps/api/wrangler.jsonc`
- `apps/api/.dev.vars.example`
- `apps/api/tests/test_comments_service.py`
- `apps/api/tests/test_comments_api.py`
- `apps/api/tests/test_posts.py`
- `apps/web/src/lib/api.ts`
- `apps/web/src/pages/api/cms/comments/[id].ts`
- `apps/web/src/components/admin/CommentsModeration.tsx`
- `apps/web/src/components/admin/AdminDashboard.tsx`
- `apps/web/tests/comments.test.mjs`

## Preparatory Refactor
`apps/api/src/routers/comments.py` (`admin_approve_comment`) manually constructs `AdminCommentRead(...)`, duplicating the mapping in `apps/api/src/comments.py` (`list_admin_comments`). Task 01 extracts a shared `to_admin_comment_read(comment, post_slug, post_title)` helper into `comments.py` with **zero functional change**, preventing 4x duplication when adding `archive`, `restore`, and new lifecycle fields.

## Testing Strategy
- **API unit tests (`apps/api/tests/test_comments_service.py`):** soft delete, archive, restore (preserving `pending` vs `approved`), permanent delete guard, empty trash, bulk mixed-state handling, `archive_stale_comments` (enabled + disabled `0`), and `purge_expired_trash` (enabled + disabled `0`).
- **API integration tests (`apps/api/tests/test_comments_api.py`, `apps/api/tests/test_posts.py`):** visitor soft delete hides from public + preserves rate limits + returns `404` on repeat `PATCH`/`DELETE`; admin soft-delete, archive, restore, permanent delete (`400` when active), empty trash, bulk action (`400`/`401` + count recompute), lazy auto-archive and 30d auto-purge sweeps, and parent post deletion with trashed/archived comments.
- **Migrations:** `alembic upgrade head` on a temporary SQLite DB and `npm run db:migrate:local` on local D1.
- **Web static check:** `npm run check:web` (`astro build && tsc && wrangler deploy --dry-run`).
- **Web Worker integration tests (`apps/web/tests/comments.test.mjs`):** `workerd` `createTestHarness` verifying `/api/cms/comments/[id]` (`action=archive|restore`, `permanent=true`), `/api/cms/comments/bulk`, `/api/cms/comments/trash`, `Cache-Control: private, no-store`, and public cache purge behavior.

## Non-Goals & Dependencies
- **Dependencies:** Zero new npm or Python packages.
- **Non-goals:** As defined in `spec.md` — no auto-purge of archived comments, no reader-facing Trash/Undo UI, no Cloudflare Cron Trigger worker, and no admin comment body editing.
