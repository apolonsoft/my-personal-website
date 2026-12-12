# Implementation Plan: Blog Post Comments

Spec: [spec.md](./spec.md) · Tasks: [tasks/index.md](./tasks/index.md)
Worktree: `/home/ahmad/projects/my-personal-website-blog-post-comments` · Branch: `feat/blog-post-comments`

## Architecture & Data Flow

```mermaid
sequenceDiagram
    participant B as "Browser (PostComments island)"
    participant W as "apps/web (/api/comments/*)"
    participant T as "Cloudflare Turnstile Siteverify"
    participant A as "apps/api (/api/posts/{slug}/comments)"
    participant D as "D1"
    participant E as "Email (send_email)"

    B->>W: "GET /api/comments/[slug]?limit=20&offset=0"
    W->>W: "Read or issue apolonsoft_vid cookie"
    W->>A: "GET + X-Visitor-Id + [Bearer admin]"
    A->>D: "Query post, my_pending, approved page"
    A-->>W: "CommentListResponse"
    W-->>B: "200 (private, no-store) + Set-Cookie"

    B->>W: "POST {author_name, body, website, cf-turnstile-response}"
    W->>W: "Reject new cookie (400), non-empty honeypot (400)"
    W->>T: "POST siteverify (secret, response, remoteip)"
    T-->>W: "{success, action, hostname}"
    W->>A: "POST + X-Visitor-Id (fail-closed 403 on bad Turnstile)"
    A->>D: "Check comments_enabled, 30s/10h rate limit, insert pending"
    A-)E: "Non-blocking HTML-escaped moderation alert"
    A-->>W: "201 CommentRead"
    W-->>B: "201 (reset Turnstile widget in finally)"

    B->>W: "POST {body, as_admin: true} (signed-in admin)"
    W->>A: "POST + Bearer JWT + X-Comment-As: admin"
    A->>D: "Insert is_author=true, status=approved; recompute comment_count"
    W->>W: "purgePublicCache (/blog/, /blog/{slug}/)"
    W-->>B: "201 CommentRead"
```

- **Edge-cached HTML stays cacheable:** `/blog/` and `/blog/<slug>/` continue to use `s-maxage=300, stale-while-revalidate=3600`. Live comments, visitor cookie issuance, and `is_mine` / `my_pending` flags run exclusively through uncached `Cache-Control: private, no-store` `/api/comments/*` and `/api/cms/comments/*` endpoints.
- **Turnstile at the BFF edge:** `apps/web` runs canonical Siteverify (`POST https://challenges.cloudflare.com/turnstile/v0/siteverify`) with `TURNSTILE_SECRET`, `TURNSTILE_HOSTNAMES`, and `action === "comment"`, failing closed with `403` before hitting `apps/api`.
- **Strict admin vs. guest separation:** Admin comments require an explicit `as_admin: true` flag on the BFF route (returning `401` if no session cookie exists) and forward `X-Comment-As: admin` + `Authorization: Bearer <jwt>` to `apps/api`. A stale or forged session cookie can never silently degrade into a Turnstile-free guest comment.

## Data Model (Migration `0004_post_comments`)

| Table / Column | Definition | Purpose |
| --- | --- | --- |
| `posts.comment_count` | `INTEGER NOT NULL DEFAULT '0'` | Denormalized count of `approved` comments for `/blog/` cards, `PostMeta`, and `PostEditorModal`. |
| `posts.comments_enabled` | `BOOLEAN NOT NULL DEFAULT '1'` | Per-post toggle to open or close guest commenting (`true` by default). |
| `post_comments.id` | `INTEGER PRIMARY KEY` | Auto-increment comment ID. |
| `post_comments.post_id` | `INTEGER NOT NULL REFERENCES posts(id)` (indexed) | Durable foreign key; survives slug renames. |
| `post_comments.visitor_hash` | `VARCHAR(64) NULL` (indexed) | Keyed HMAC-SHA256 of `apolonsoft_vid`; `NULL` for verified admin author comments. |
| `post_comments.author_name` | `VARCHAR(80) NOT NULL` | Plain-text display name (or admin `User.full_name`). |
| `post_comments.body` | `VARCHAR(2000) NOT NULL` | Normalized plain-text body (line breaks preserved). |
| `post_comments.is_author` | `BOOLEAN NOT NULL DEFAULT '0'` | Verified site-owner badge flag. |
| `post_comments.status` | `VARCHAR(16) NOT NULL DEFAULT 'pending'` (indexed) | `'pending'` or `'approved'`. |
| `post_comments.created_at` | `DATETIME NOT NULL` (indexed) | UTC creation timestamp (also used for rate-limit queries and sorting). |
| `post_comments.updated_at` | `DATETIME NOT NULL` | Last update timestamp. |
| `post_comments.edited_at` | `DATETIME NULL` | Populated only when comment body is edited via `PATCH`, so approving a comment never shows `(edited)`. |

- **Atomic counter consistency:** After any operation that creates an approved comment, approves a pending comment, demotes an edited approved comment to `pending`, or deletes a comment:
  ```sql
  UPDATE posts
  SET comment_count = (
      SELECT COUNT(id) FROM post_comments
      WHERE post_id = :post_id AND status = 'approved'
  )
  WHERE id = :post_id;
  ```
- **Post deletion:** `delete_post` in `apps/api/src/routers/posts.py` deletes `PostComment` rows for `post.id` alongside `PostView` and `PostVote` before deleting the `Post` row.

## API Design (`apps/api`)

### Service (`apps/api/src/comments.py`)
- Constants: `COOLDOWN_SECONDS = 30`, `HOURLY_LIMIT = 10`, `DEFAULT_PAGE_SIZE = 20`, `MAX_PAGE_SIZE = 50`.
- Normalization: `normalize_author_name(name)` trims and enforces `1..80` chars; `normalize_comment_body(body)` converts `\r\n`/`\r` to `\n`, collapses 3+ consecutive newlines to `\n\n`, trims, and enforces `1..2000` chars.
- Rate limiting: `check_guest_rate_limit(session, visitor_hash, now)` queries `post_comments` for rows matching `visitor_hash` created within the last `30` seconds (`429`) and counts rows within the last `3600` seconds (`>= 10` → `429`).
- Operations:
  - `recompute_comment_count(session, post_id)`
  - `list_public_comments(session, post, visitor_hash, is_admin, admin_name, limit, offset)` → returns `my_pending` (only on `offset == 0`) + newest-first (`created_at DESC, id DESC`) approved slice with `has_more` and `next_offset`; computes `is_mine = (not comment.is_author and visitor_hash is not None and comment.visitor_hash == visitor_hash)` and never serializes `visitor_hash`.
  - `create_guest_comment(session, post, visitor_hash, author_name, body)` → checks `comments_enabled`, enforces rate limit, inserts `status="pending"`.
  - `create_author_comment(session, post, admin_user, body)` → inserts `is_author=True, status="approved"` using `admin_user.full_name` and recomputes `comment_count`.
  - `update_own_comment(session, post, comment, visitor_hash, body)` → verifies `post.comments_enabled`, `not comment.is_author`, and `comment.visitor_hash == visitor_hash`; updates `body`, `updated_at`, `edited_at`; demotes `approved` → `pending` and recomputes `comment_count`, returning `(updated_comment, needs_alert=True)`.
  - `delete_comment_and_recompute(session, comment)` → deletes row and recomputes `comment_count`.
  - `list_admin_comments(session, status_filter, limit, offset)` → joins `Post` for `post_slug` / `post_title`, returns `pending_count`, `items`, `has_more`, `next_offset`.
  - `approve_comment(session, comment)` → sets `status="approved"`, `updated_at=utcnow()` (leaves `edited_at` unchanged), recomputes `comment_count`.
  - `send_moderation_alert(request, session, email_sender, post, comment)` → looks up primary active admin email (falling back to `settings.email_from`), builds plain-text + HTML body with `html.escape` on `post.title`, `comment.author_name`, and `comment.body`, and logs/swallows any delivery errors.

### Router (`apps/api/src/routers/comments.py`)
All endpoints set `Cache-Control: private, no-store`.

| Method & Path | Auth / Headers | Behavior |
| --- | --- | --- |
| `GET /api/posts/{slug}/comments` | Optional `X-Visitor-Id`, optional `Authorization` | `404` if post missing/draft; returns `CommentListResponse` (`limit` 1..50, default 20). |
| `POST /api/posts/{slug}/comments` | Guest: `X-Visitor-Id`; Admin: `X-Comment-As: admin` + `Authorization` | `400` on missing/bad `X-Visitor-Id` or non-empty honeypot; `401` if `X-Comment-As: admin` fails admin auth; `403` if guest and `!comments_enabled`; `429` on rate limit; `201 CommentRead`. |
| `PATCH /api/posts/{slug}/comments/{comment_id}` | `X-Visitor-Id` | `404` if post/comment missing; `403` if `!comments_enabled`, `is_author`, or not owner; updates body, resets to `pending`, sends alert, returns `CommentRead`. |
| `DELETE /api/posts/{slug}/comments/{comment_id}` | `X-Visitor-Id` | `404` if post/comment missing; `403` if `is_author` or not owner; deletes row (allowed even if `!comments_enabled`); returns `204`. |
| `GET /api/comments` | `require_admin` | Lists comments filtered by `status=pending|approved|all` (`limit`, `offset`). |
| `POST /api/comments/{comment_id}/approve` | `require_admin` | Approves comment, recomputes `comment_count`, returns `AdminCommentRead`. |
| `DELETE /api/comments/{comment_id}` | `require_admin` | Deletes any comment, recomputes `comment_count`, returns `204`. |

## Frontend & BFF Design (`apps/web`)

| Piece | File | Notes |
| --- | --- | --- |
| Worker Env types | `src/env.d.ts` | Add `PUBLIC_TURNSTILE_SITEKEY`, `TURNSTILE_SECRET`, `TURNSTILE_HOSTNAMES`, `TURNSTILE_SITEVERIFY_URL`. |
| API types | `src/lib/api.ts` | Add `comment_count` & `comments_enabled` on `ApiPost`; add `ApiComment`, `ApiCommentList`, `ApiAdminComment`, `ApiAdminCommentList`. |
| Turnstile verify | `src/lib/turnstile.ts` | Canonical `verifyTurnstileToken` checking `success === true`, `action === "comment"`, and `hostname` against `TURNSTILE_HOSTNAMES` allowlist; 10s timeout; fail closed. |
| Public BFF routes | `src/pages/api/comments/[slug].ts`, `src/pages/api/comments/[slug]/[id].ts` | Manage `apolonsoft_vid`, reject guest writes without established cookie (`400`), enforce honeypot (`400`) & Turnstile (`403`), forward `X-Comment-As: admin` + Bearer JWT when `as_admin: true`, set `Cache-Control: private, no-store`, and call `purgePublicCache` on approved mutations. |
| Admin BFF routes | `src/pages/api/cms/comments.ts`, `src/pages/api/cms/comments/[id].ts` | Authenticated proxy (`proxyAuthenticatedRequest`) + `Cache-Control: private, no-store` + `purgePublicCache` on approve/delete. |
| Counts & mapping | `src/lib/engagement.ts`, `src/lib/posts.ts`, `src/components/PostMeta.astro` | Optional `comments?: number` on `EngagementStats`, mapped from `post.comment_count`; renders `· N comments` on `/blog/` cards and post header. |
| Reader UI | `src/components/PostComments.tsx`, `src/layouts/BlogPost.astro` | Plain-text comment list (`whitespace-pre-line`), `Load more` pagination, visitor's own pending section + edit/delete, guest form with hidden honeypot + explicit Turnstile widget (`?render=explicit`, reset in `finally`), admin author form, and closed-comments notice. |
| Post editor toggle | `src/components/admin/PostEditorModal.tsx` | Read-only `comment_count` in stats row + **Allow reader comments** checkbox (`comments_enabled`). |
| Moderation UI | `src/components/admin/CommentsModeration.tsx`, `src/components/admin/AdminDashboard.tsx` | **Comments** tab with pending badge, `Pending` / `Approved` / `All` filters, **Approve** & **Delete**, and synced post counts. |

## Affected Files

**Created:**
- `apps/api/src/comments.py`
- `apps/api/src/routers/comments.py`
- `apps/api/alembic/versions/0004_post_comments.py`
- `apps/api/migrations_d1/0004_post_comments.sql`
- `apps/api/tests/test_comments_service.py`
- `apps/api/tests/test_comments_api.py`
- `apps/web/src/lib/turnstile.ts`
- `apps/web/src/pages/api/comments/[slug].ts`
- `apps/web/src/pages/api/comments/[slug]/[id].ts`
- `apps/web/src/pages/api/cms/comments.ts`
- `apps/web/src/pages/api/cms/comments/[id].ts`
- `apps/web/src/components/PostComments.tsx`
- `apps/web/src/components/admin/CommentsModeration.tsx`
- `apps/web/tests/comments.test.mjs`

**Modified:**
- `apps/api/src/models.py`
- `apps/api/src/main.py`
- `apps/api/src/routers/posts.py`
- `apps/api/tests/test_posts.py`
- `apps/web/astro.config.mjs` (preparatory typecheck fix)
- `apps/web/src/env.d.ts`
- `apps/web/src/lib/api.ts`
- `apps/web/src/lib/engagement.ts`
- `apps/web/src/lib/posts.ts`
- `apps/web/src/components/PostMeta.astro`
- `apps/web/src/layouts/BlogPost.astro`
- `apps/web/src/components/admin/PostEditorModal.tsx`
- `apps/web/src/components/admin/AdminDashboard.tsx`

## Preparatory Refactor
`main` currently has 2 `tsc` errors blocking `npm run check:web`: an unused `// @ts-expect-error` comment in `apps/web/astro.config.mjs` and a missing `formatCountLabel` import in `apps/web/src/components/admin/PostEditorModal.tsx`. Task 01 resolves these with zero functional changes before feature tasks modify `PostEditorModal.tsx` or rely on `npm run check:web`.

## Testing Strategy
- **API unit tests (`apps/api/tests/test_comments_service.py`):** normalization, bounds, rate-limit cooldown & hourly cap, `recompute_comment_count` accuracy, edit-to-pending demotion, `edited_at` separation from approval, and email sender exception resilience.
- **API integration tests (`apps/api/tests/test_comments_api.py`, `apps/api/tests/test_posts.py`):** `400`/`401`/`403`/`404`/`429` status codes, visitor ownership checks, `visitor_hash` non-disclosure, admin author comments, moderation lifecycle, `InMemoryEmailSender` assertions, `Cache-Control: private, no-store`, `comments_enabled`, and cascading post deletion.
- **Migrations:** `alembic upgrade head` on a temporary SQLite DB and `npm run db:migrate:local` against local D1.
- **Web static checks:** `npm run check:web` (`astro build && tsc && wrangler deploy --dry-run`).
- **Web Worker integration tests (`apps/web/tests/comments.test.mjs`):** Wrangler `createTestHarness` (`workerd`) with mocked Turnstile Siteverify and API Worker fixture covering cookie enforcement, honeypot rejection, Turnstile pass/fail/action/hostname/replay, forged session rejection, admin author comments, visitor edit/delete, admin moderation, and `/blog/` + `/blog/<slug>/` rendering.

## Non-Goals & Dependencies
- **Dependencies:** None added (reuses FastAPI, SQLModel, Alembic, Astro, React, Wrangler, and native `fetch`).
- **Non-goals:** As listed in `spec.md` — no reader accounts, nested replies, Markdown/HTML in comments, commenter approval emails, or admin rewriting of guest comment bodies.
