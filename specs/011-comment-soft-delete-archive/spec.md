# Feature Specification: Comment Soft Delete & Archive

| Field | Value |
| --- | --- |
| Feature branch | `feat/comment-soft-delete-archive` |
| Worktree | `/home/ahmad/projects/my-personal-website-comment-soft-delete-archive` |
| Created | 2026-12-13 |
| Status | Approved on 2026-12-13 |

## Overview
Extend the blog commenting system with non-destructive **Soft Delete (Trash)** and **Archive** lifecycles, **Restore** back to each comment's prior moderation status, automatic retention sweeps (auto-archiving stale comments and auto-purging expired Trash), and **bulk moderation** in Studio Admin.

Work spans `apps/api` (FastAPI + SQLModel + Alembic + D1 SQL migration) and `apps/web` (Astro BFF routes + `CommentsModeration.tsx` + `AdminDashboard.tsx`).

## Current State (Relevant Findings)
- **Hard deletes only:** Both visitor deletion (`DELETE /api/posts/{slug}/comments/{comment_id}`) and admin deletion (`DELETE /api/comments/{comment_id}`) permanently delete `PostComment` rows via `delete_comment_and_recompute` in `apps/api/src/comments.py`.
- **Single status column:** `PostComment` in `apps/api/src/models.py` stores `status` (`"pending"` | `"approved"`), `created_at`, `updated_at`, and `edited_at`. `posts.comment_count` counts `status == "approved"`.
- **Rate-limit window:** `check_guest_rate_limit` queries `PostComment` rows by `visitor_hash` over the last 30 seconds and 1 hour.
- **Admin UI & BFF:** `CommentsModeration.tsx` filters `Pending`, `Approved`, and `All` with single-item **Approve** and **Delete** buttons proxied through `apps/web/src/pages/api/cms/comments.ts` and `apps/web/src/pages/api/cms/comments/[id].ts`, which purge edge cache for `/blog/` and affected `/blog/<slug>/` pages.
- **D1 migrations:** Managed in `apps/api/migrations_d1/000N_*.sql` (+ Alembic mirror). Next migration is `0005`.

## Answered Clarifications
1. **Soft Delete vs. Archive roles:**
   - **Soft Delete (Trash):** Both visitor delete and admin delete move the comment to Trash instead of hard-deleting it immediately. Only the admin can permanently delete trashed comments.
   - **Archive:** Admin action to cleanly hide older or off-topic comments without deleting them; archiving is triggered **both** manually by the admin and automatically.
2. **Restore behavior:** Restoring a comment from either **Trash** or **Archived** returns it to its **prior moderation status** (`approved` or `pending` before it was removed/archived).
3. **Admin UI & retention:** `CommentsModeration.tsx` gains **Archived** and **Trash** filter views alongside `Pending` / `Approved` / `All`, **Delete permanently** (plus **Empty Trash**), **bulk selection & bulk actions**, and a **30-day auto-purge** retention window for trashed comments.

## Approaches Considered
| Option | Summary | Trade-off |
| --- | --- | --- |
| **A. Orthogonal `archived_at` + `deleted_at`/`deleted_by` columns on `post_comments` (chosen)** | Keep `status` (`"pending"` \| `"approved"`) untouched as the moderation status; add nullable `archived_at`, `deleted_at`, and `deleted_by` columns plus lazy/on-access maintenance sweeps. | Restoring preserves exact prior status with zero extra snapshot columns; soft-deleted rows remain in D1 to enforce visitor rate limits; zero new bindings or cron infrastructure required. |
| B. Overloading `status` enum (`"archived"`, `"deleted"`) + `previous_status` column | Store all lifecycle states in one string column and save `previous_status` separately. | Couples moderation state with retention state, requires extra synchronization on restore, and complicates status validation. |
| C. Separate `archived_comments` / `deleted_comments` archive tables | Move rows between SQL tables on archive/delete/restore. | Duplicates schemas/migrations, breaks ID stability and rate-limit queries across tables, and requires multi-statement moves in D1. |

## User Stories & Acceptance Criteria

### US-1: Visitor or admin soft-deletes a comment to Trash
- **Given** a published post with a reader comment,
- **When** the comment's creator deletes it (`DELETE /api/posts/{slug}/comments/{id}`), or the admin deletes any non-trashed comment (`DELETE /api/comments/{id}`),
- **Then** the comment is **not** removed from D1; instead `deleted_at` is set to the current UTC timestamp and `deleted_by` is set to `"visitor"` or `"admin"`, `posts.comment_count` is recomputed immediately, and public edge cache is purged when an approved comment is removed.
- **And** the comment immediately disappears from public `GET /api/posts/{slug}/comments` (`items`, `my_pending`, and `comment_count`), and subsequent visitor `PATCH` or `DELETE` requests for that comment return `404`.
- **And** the soft-deleted row still counts toward the visitor's 30-second cooldown and 10/hour rate limit.

### US-2: Admin archives and restores comments manually
- **Given** an active (non-trashed) comment in Studio Admin,
- **When** the admin clicks **Archive**,
- **Then** `archived_at` is set to the current UTC timestamp, `posts.comment_count` is recomputed immediately (decrementing if it was `approved`), public edge cache is purged, and the comment no longer appears publicly on the blog post.
- **When** the admin switches to **Archived** or **Trash** and clicks **Restore** on a comment,
- **Then** `archived_at`, `deleted_at`, and `deleted_by` are cleared, the comment returns to its exact prior `status` (`approved` or `pending`), `posts.comment_count` is recomputed (incrementing if `approved`), and public edge cache is purged.

### US-3: Automatic archiving and 30-day Trash auto-purge
- **Given** active (non-trashed, non-archived) comments whose `created_at` is older than `COMMENT_ARCHIVE_AFTER_DAYS` (default `90` days),
- **When** comment maintenance runs (automatically during comment list/moderation sweeps),
- **Then** those comments are archived (`archived_at = now`) and affected posts' `comment_count` values are recomputed.
- **Given** trashed comments whose `deleted_at` is older than `COMMENT_TRASH_RETENTION_DAYS` (default `30` days),
- **When** admin moderation or maintenance sweeps run,
- **Then** those expired Trash rows are permanently purged from D1.

### US-4: Admin permanently deletes comments or empties Trash
- **Given** comments in **Trash** (`deleted_at IS NOT NULL`),
- **When** the admin clicks **Delete permanently** on an item (or **Empty Trash**),
- **Then** the row(s) are permanently deleted from D1 and cannot be restored.
- **And** permanent deletion of an active (non-trashed) comment via the permanent-delete endpoint is rejected (`400`) so active comments must pass through Trash first.

### US-5: Admin filters, views counts, and runs bulk moderation actions
- **Given** the **Comments** tab in `AdminDashboard.tsx`,
- **Then** the admin sees filter tabs for `Pending`, `Approved`, `Archived`, `Trash`, and `All` (all non-trashed comments), along with counts for `Pending`, `Archived`, and `Trash`.
- **When** the admin selects one or more comments using checkboxes (or **Select all**) and chooses a bulk action (**Approve**, **Archive**, **Move to Trash**, **Restore**, or **Delete permanently**),
- **Then** a single bulk request (`POST /api/cms/comments/bulk`) applies the action to all selected IDs, recomputes `comment_count` for every affected post, purges public edge cache for affected post slugs, and updates the UI counts and list cleanly.

## Functional Requirements
- **FR-1 Orthogonal Lifecycle Columns:** `PostComment` adds `archived_at: Optional[datetime] = None` (indexed), `deleted_at: Optional[datetime] = None` (indexed), and `deleted_by: Optional[str] = None` (`"visitor"` | `"admin"`, max 16 chars). `status` continues to hold `"pending"` or `"approved"` so restoring always preserves prior moderation status.
- **FR-2 Active Comment Visibility & Counter Invariant:** A comment is **active** only when `deleted_at IS NULL AND archived_at IS NULL`. `posts.comment_count` must always equal `COUNT(post_comments.id) WHERE post_id = :id AND status = 'approved' AND archived_at IS NULL AND deleted_at IS NULL`, recomputed atomically in the same transaction on any soft delete, archive, restore, auto-archive, approve, edit-to-pending, or create-author operation.
- **FR-3 Public & Visitor Scoping:** Public `GET /api/posts/{slug}/comments` returns only active comments (`deleted_at IS NULL AND archived_at IS NULL`). Visitor `PATCH` and `DELETE` return `404` if the target comment is already trashed or archived. Visitor `DELETE` soft-deletes (`deleted_at = now, deleted_by = "visitor"`) and recomputes `comment_count`.
- **FR-4 Rate-Limit Integrity:** `check_guest_rate_limit` continues counting all `PostComment` rows matching `visitor_hash` within the cooldown/hourly window regardless of `deleted_at` or `archived_at`, preventing delete-and-repost spam.
- **FR-5 Admin Lifecycle Endpoints (all `require_admin`, `Cache-Control: private, no-store`):**
  - `GET /api/comments?status=pending|approved|archived|trash|all&limit=50&offset=0` returns `pending_count`, `archived_count`, `trash_count`, `items` (including `archived_at`, `deleted_at`, `deleted_by`), `has_more`, and `next_offset`.
  - `POST /api/comments/{id}/approve` approves an active pending comment (`409` if trashed or archived).
  - `POST /api/comments/{id}/archive` archives a non-trashed comment (`409` if trashed).
  - `POST /api/comments/{id}/restore` clears `deleted_at`, `deleted_by`, and `archived_at` and recomputes `comment_count`.
  - `DELETE /api/comments/{id}` soft-deletes a non-trashed comment (`deleted_at = now, deleted_by = "admin"`, clears `archived_at`) and recomputes `comment_count`.
  - `DELETE /api/comments/{id}/permanent` hard-deletes a trashed comment (`400` if not in Trash).
  - `DELETE /api/comments/trash` permanently purges all trashed comments.
  - `POST /api/comments/bulk` accepts `{ ids: list[int], action: "approve" | "archive" | "trash" | "restore" | "permanent_delete" }`, applies the valid transition per item in one transaction, recomputes `comment_count` for affected posts, and returns affected post slugs so the BFF purges public cache.
- **FR-6 Automatic Retention Sweeps:**
  - Configurable settings in `apps/api/src/config.py`: `COMMENT_ARCHIVE_AFTER_DAYS` (default `90`, `0` disables) and `COMMENT_TRASH_RETENTION_DAYS` (default `30`, `0` disables).
  - `archive_stale_comments(session, now, archive_after_days)` sets `archived_at = now` on active comments with `created_at <= now - timedelta(days=archive_after_days)` and recomputes `comment_count` for affected posts. Invoked automatically on public and admin comment list reads when enabled.
  - `purge_expired_trash(session, now, retention_days)` hard-deletes trashed comments with `deleted_at <= now - timedelta(days=retention_days)`. Invoked automatically on admin comment list reads when enabled.
- **FR-7 Parent Post Cascade Delete:** `DELETE /api/posts/{slug}` continues hard-deleting **all** `PostComment` rows for `post.id` (including archived and trashed rows) before deleting the post so D1 foreign keys never fail.
- **FR-8 BFF Cache Isolation & Purging:** All new/updated `/api/cms/comments*` and `/api/comments*` responses set `Cache-Control: private, no-store`, and any admin/visitor mutation that changes visible counts purges `/blog/` and affected `/blog/<slug>/` edge caches via `purgePublicCache`.

## Edge Cases
- **Double soft delete / already archived:** Visitor `DELETE` on an already trashed or archived comment returns `404`. Admin `archive` on an already archived comment is idempotent (`200`); `archive` on a trashed comment returns `409` (must restore first).
- **Trashing an archived comment:** Moving an archived comment to Trash sets `deleted_at = now, deleted_by = "admin"` and clears `archived_at` so restoring it later brings it back to active `pending`/`approved`, not back to `archived`.
- **Approving a trashed/archived comment:** Rejected (`409`); admin restores first before approving (or restoring returns it to `approved` if it was previously approved).
- **Pending badge in Studio Admin:** `pending_count` counts only **active** pending comments (`status == "pending" AND archived_at IS NULL AND deleted_at IS NULL`), so archived or trashed pending spam does not inflate the moderation queue badge.
- **Bulk actions with mixed states:** `POST /api/comments/bulk` skips rows where the requested action does not apply (e.g., `approve` ignores already-approved/trashed rows; `permanent_delete` ignores non-trashed rows) and reports `{ updated_count, affected_post_slugs }` cleanly without failing the whole batch.
- **Zero-day config disabling sweeps:** Setting `COMMENT_ARCHIVE_AFTER_DAYS=0` or `COMMENT_TRASH_RETENTION_DAYS=0` disables the corresponding automatic sweep cleanly (useful for selective testing or opting out).

## Non-Goals
- Automatic permanent deletion of **archived** comments (archive is indefinite long-term hiding, unlike 30-day Trash).
- A reader-facing "My Trash / Undo Delete" UI on the public blog post page after confirmation.
- Cloudflare Cron Trigger workers or separate scheduled worker deployments (sweeps run deterministically on request paths with zero new infra).
- Editing comment text from the admin moderation UI.

## Calls Made by the Assistant (Please Check)
1. **Closing comments (`comments_enabled = false`) still keeps existing active comments visible** (matching `010-blog-post-comments` US-6 & existing tests), while **age-based auto-archiving** runs automatically after **`90` days** (`COMMENT_ARCHIVE_AFTER_DAYS=90`). Let me know if closing comments on a post should *also* automatically archive all active comments on that post.
2. **Restoring returns comments to their prior `status`** (`pending` or `approved`), rather than forcing previously approved comments back through `pending`.
3. **Permanent deletion requires comments to be in Trash first** (`400` if called on a non-trashed comment), and Trash auto-purges after **`30` days** (`COMMENT_TRASH_RETENTION_DAYS=30`).
4. **The `All` filter tab in `CommentsModeration.tsx` shows all non-trashed comments** (`Pending` + `Approved` + `Archived`), keeping `Trash` isolated until clicked.
5. **Trash and Archive rows stay in D1 for rate-limiting** (`30s` cooldown and `10/hr`), and **author comments** are subject to the same 90-day auto-archive window unless manually restored (say if author comments should be exempt from age auto-archiving).
6. **Automatic sweeps run lazily on list/moderation reads** instead of adding a new Cloudflare Cron Trigger worker, keeping infrastructure unchanged.
