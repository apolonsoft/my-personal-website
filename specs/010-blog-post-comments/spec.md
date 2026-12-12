# Feature Specification: Blog Post Comments

| Field | Value |
| --- | --- |
| Feature branch | `feat/blog-post-comments` |
| Worktree | `/home/ahmad/projects/my-personal-website-blog-post-comments` |
| Created | 2026-12-12 |
| Status | Approved on 2026-12-12 |

## Overview
Readers can leave plain-text comments on published blog posts without creating an account, edit or delete their own comments via their browser's anonymous visitor cookie, and browse approved comments in a paginated flat list below each article. New reader comments enter a pending moderation queue protected by both **Cloudflare Turnstile** and **honeypot + per-visitor rate limiting**, trigger an email alert to the site owner, and appear publicly once approved in the Studio Admin dashboard. Posts also support a per-post toggle to close or open commenting, and approved comment counts appear across `PostMeta`, `/blog/` cards, the post page, and the admin post editor.

Work spans `apps/api` (FastAPI on Cloudflare Python Workers + D1 + `send_email`) and `apps/web` (Astro SSR on Cloudflare Workers + React islands + `API` service binding).

## Current State (Relevant Findings)
- **No reader accounts:** `apps/api/src/models.py` only stores admin `users`. Anonymous reader identity already exists in `apps/web/src/lib/visitor.ts` (`HttpOnly`, `Secure`, `SameSite=Lax`, ~1-year UUID cookie) and `apps/api/src/engagement.py` (`hash_visitor_id` HMAC-SHA256 digest).
- **Edge-cached HTML + BFF proxy:** `/blog/` and `/blog/<slug>/` HTML responses are cached at the edge (`s-maxage=300, stale-while-revalidate=3600` in `apps/web/src/middleware.ts` + `apps/web/src/lib/cache.ts`). Dynamic per-visitor state cannot be baked into post HTML or set cookies on cached page responses; browsers call `apps/web` `/api/*` BFF routes (`Cache-Control: private, no-store`), which forward over the `API` Worker service binding.
- **Denormalized post counters:** `posts` already stores `view_count`, `like_count`, and `dislike_count`, rendered by `PostMeta.astro`, `/blog/index.astro`, and `PostEditorModal.tsx`.
- **Admin & email primitives:** `AdminDashboard.tsx` already hosts tab-based Studio Admin views (`Posts`, `Profile`), and `apps/api/src/email_service.py` wraps Cloudflare Email Sending (`env.EMAIL`) with `ConsoleEmailSender` in dev and `InMemoryEmailSender` in `pytest`.
- **D1 migrations:** Managed in `apps/api/migrations_d1/000N_*.sql` (+ Alembic mirror). Next migration is `0004`.

## Answered Clarifications
1. **Commenter identity & author badge:** Readers comment without signing up (guest display name, no reader account). Authenticated admin comments carry a verified **Author** badge.
2. **Moderation & anti-spam:** Reader comments wait in a **pending moderation queue** until approved by the admin. Spam protection uses **both** Cloudflare Turnstile (server-side Siteverify) **and** lightweight server-side defenses (honeypot field + per-visitor cooldown/rate limit via the existing visitor hash).
3. **Structure, formatting & self-service edits/deletes:** Flat list (no nested replies); plain-text bodies only (preserving line breaks); visitors can edit and delete their own comments via their anonymous visitor cookie.
4. **Surface area, notifications, toggle & pagination:** Approved comment counts appear in `PostMeta` / `/blog/` list cards, the post comment section, and `PostEditorModal`; `AdminDashboard.tsx` gets a moderation tab; `email_service.py` sends email alerts on new pending comments; posts include a per-post toggle to close/open comments; public comments use pagination / load-more limits.

## Approaches Considered
| Option | Summary | Trade-off |
| --- | --- | --- |
| **A. D1 `post_comments` table + denormalized `posts` fields + Astro BFF Turnstile/cookie proxy (chosen)** | Store comments in D1 keyed by `post_id` and `visitor_hash`; add `comment_count` and `comments_enabled` on `posts`; verify Turnstile at submission and enforce honeypot + D1 rate limits; hydrate comments via a React island on `BlogPost.astro` and moderate in `AdminDashboard.tsx`. | Reuses existing D1, visitor cookie, service binding, email sender, and admin UI with zero new npm/PyPI dependencies. |
| B. Third-party embed (Giscus / Disqus / Utterances) | Offload storage, moderation, and spam filtering to an external widget. | Requires GitHub/external accounts (violating guest commenting) or injects heavy third-party trackers, and cannot integrate cleanly with D1 `PostMeta` counts or `AdminDashboard`. |
| C. Cloudflare Durable Object per post | Per-post stateful actor storing comments and rate-limit state in DO SQLite. | Extra Worker binding, migration complexity, and cross-post aggregation overhead for admin moderation queues—overkill at personal-blog scale. |

## User Stories & Acceptance Criteria

### US-1: Reader browses comments on a blog post
- **Given** a published post at `/blog/<slug>/`,
- **When** the page loads,
- **Then** a `PostComments` island below the article body fetches and displays approved comments in a flat list (newest first, up to 20 per page) with commenter display name, **Author** badge (when posted by the admin), formatted timestamp, `(edited)` marker when edited, and plain-text body with line breaks preserved.
- **When** more than one page of approved comments exists, a **Load more** button fetches and appends the next page without full-page reload.
- **When** the current visitor has unapproved comments of their own on that post (matched via their `HttpOnly` visitor cookie), those comments are also visible **only to that visitor** at the top of the list with a **Pending approval** badge.
- If the comments fetch fails, the article remains completely readable and the comment section shows a non-disruptive retry/error message.

### US-2: Reader submits a new comment
- **Given** a published post with `comments_enabled = true`,
- **When** a reader enters a display name and plain-text comment, completes Cloudflare Turnstile, leaves the hidden honeypot empty, and submits,
- **Then** the comment is saved with `status = "pending"`, the Turnstile widget resets (single-use token), the reader immediately sees their comment marked **Pending approval**, and the public `comment_count` does not increment until the admin approves it.
- **When** Turnstile verification fails, the honeypot is filled, cookies are disabled/missing, or the visitor exceeds the cooldown/rate limit, submission is rejected with an appropriate HTTP status (`400` / `403` / `429`), nothing is stored, and the reader's typed text is preserved in the form for retry (with Turnstile reset).

### US-3: Visitor edits or deletes their own comment
- **Given** a visitor viewing a post where one or more comments match their `visitor_hash` (`is_mine = true`, non-author comment),
- **When** they edit a comment's body and save,
- **Then** the body and `updated_at` update; if the comment was previously `approved`, its status resets to `pending` (preventing post-approval spam swaps), `comment_count` is recomputed immediately, and an admin notification email is triggered.
- **When** they delete their own comment and confirm,
- **Then** the comment row is deleted from D1 and `comment_count` is recomputed immediately.
- Visitors cannot edit or delete comments belonging to another visitor or to the admin (`403` / `404`).

### US-4: Admin posts an official author comment
- **Given** the admin is signed in (valid admin session cookie) and submits a comment on a published post,
- **Then** the comment uses the admin's profile `full_name`, is stored with `is_author = true` and `status = "approved"` immediately (skipping the pending queue, Turnstile challenge, and self-email alert), increments `comment_count`, and renders publicly with an **Author** badge.

### US-5: Admin moderates comments & receives email alerts
- **Given** a reader submits a pending comment (or edits an approved comment back to pending),
- **Then** `apps/api` sends a non-blocking transactional email via `email_service.py` to the admin user's email containing the post title, commenter display name, plain-text snippet, and link to `/admin`.
- **Given** the admin opens Studio Admin (`/admin`),
- **When** they switch to the **Comments** tab,
- **Then** they see a filterable queue (`Pending` default, `Approved`, `All`) with a pending count indicator, showing each comment's post title/link, author name, status, timestamp, `(edited)` marker, and body, with one-click **Approve** (for pending) and **Delete** (for any comment) actions. Approving or deleting immediately recomputes `posts.comment_count`.

### US-6: Per-post comments toggle & counts across the site
- **Given** `/blog/` or any view rendering `PostMeta`,
- **Then** each post displays its approved `comment_count` alongside views, likes, and dislikes (server-rendered on `/blog/` within the edge-cache window).
- **Given** the admin opens `PostEditorModal`,
- **Then** existing posts display read-only approved `comment_count` alongside engagement counts, and both new and existing posts expose an **Allow reader comments** toggle (`comments_enabled`, defaulting to `true`).
- **Given** a post has `comments_enabled = false`,
- **Then** existing approved comments remain visible below the post, the submission form is replaced by a *"Comments are closed on this post."* message, and `POST` comment creation requests for that post are rejected (`403`) for guests.

## Functional Requirements
- **FR-1 Guest Identity & Visitor Cookie:** Readers submit `author_name` (trimmed, 1–80 chars) and `body` (trimmed after `\r\n` → `\n` normalization, 1–2000 chars). No reader signup or email is required. `apps/web` issues/reads the existing `HttpOnly` visitor UUID cookie (`getOrCreateVisitorId`) on uncached `/api/comments/*` routes (never on cached HTML); `apps/api` stores only `hash_visitor_id(secret, visitor_id)`, never the raw cookie value. Write requests (`POST`, `PATCH`, `DELETE`) from guests without an established visitor cookie are rejected (`400`) after issuing the cookie, matching `PostEngagement` behavior.
- **FR-2 Verified Author Comments:** When a comment creation request carries a valid admin JWT, `apps/api` sets `is_author = true`, populates `author_name` from the authenticated `User.full_name`, sets `status = "approved"`, bypasses guest Turnstile/cooldown checks, and does not send a self-notification email. Guests cannot set `is_author`.
- **FR-3 Cloudflare Turnstile Verification:** Guest comment creation requires a `cf-turnstile-response` token verified server-side against `https://challenges.cloudflare.com/turnstile/v0/siteverify` with `TURNSTILE_SECRET`. Verification fails closed (`403`) unless `success === true`, `action === "comment"`, and `hostname` matches the deployment's configured `TURNSTILE_HOSTNAMES` allowlist (production allowlists must never include `localhost` or `127.0.0.1`). Because Turnstile tokens are single-use, the frontend renders the widget explicitly (`?render=explicit`) and calls `window.turnstile.reset(widgetId)` after every submission attempt.
- **FR-4 Honeypot & Per-Visitor Rate Limit:** Guest comment creation includes an off-screen/hidden honeypot field (e.g., `website`) that must be empty (`""`); non-empty values are rejected (`400`). In addition, `apps/api` enforces a D1-backed per-visitor rate limit using `visitor_hash`: minimum **30-second cooldown** between comment creations by the same visitor and maximum **10 comments per rolling hour** across posts (`429 Too Many Requests`).
- **FR-5 Moderation Queue & Re-Moderation on Edit:** Guest comments are created with `status = "pending"`. Only `status = "approved"` comments are returned to other visitors or counted in `posts.comment_count`. A comment's own creator (matched via `visitor_hash`) receives their own `pending` comments on `GET` with `status: "pending"` and `is_mine: true`. If a visitor edits (`PATCH`) one of their own previously `approved` comments, `status` resets to `"pending"`, `updated_at` is updated, `posts.comment_count` is recomputed, and a new moderation email alert is sent.
- **FR-6 Self-Service Edit & Delete:** `PATCH` and `DELETE` on a reader comment succeed only when the caller's `visitor_hash` matches the comment's stored `visitor_hash` and `is_author == false` (or via admin moderation endpoints for admin deletion). `visitor_hash` is never serialized in any API response; ownership is exposed solely as boolean `is_mine`.
- **FR-7 Plain Text & XSS Safety:** Comment bodies and author names are stored and rendered strictly as plain text (never parsed as Markdown or HTML). Multi-line breaks in `body` are rendered via text nodes with CSS `white-space: pre-line` (collapsing 3+ consecutive newlines to 2 on save for tidy layout). HTML bodies in admin notification emails must HTML-escape `author_name`, `body`, and post fields (`html.escape`).
- **FR-8 Flat List & Pagination:** Comments have no `parent_id` or threading. Public post comments list in reverse chronological order (`created_at DESC, id DESC`) with a default page size of **20** (max `50`) and cursor/offset `has_more` pagination powering a **Load more** button. Own pending comments for the requesting visitor are returned alongside the first page without inflating public page counts.
- **FR-9 Per-Post Close Toggle & Durable `post_id` Foreign Key:** `posts` adds `comments_enabled: bool = True` and `comment_count: int = 0`. Comments reference `posts.id` (surviving post slug renames). Deleting a post deletes all of its comments in the same transaction. Unpublished/draft or unknown posts return `404` on public comment endpoints. When `comments_enabled == false`, public `GET` still returns approved comments (and a visitor's existing comments can still be deleted by them), while guest `POST` (and guest `PATCH`) returns `403`.
- **FR-10 Denormalized Counter Consistency:** `posts.comment_count` always equals `COUNT(post_comments.id) WHERE post_id = :id AND status = 'approved'`, updated via SQL subquery recomputation in the same transaction as any create (admin), approve, edit-to-pending, or delete operation. `PostRead` (including `include_content=false` lists) exposes `comment_count` and `comments_enabled`.
- **FR-11 Admin Moderation API & UI:** Authenticated admin endpoints list comments filtered by `status` (`pending` | `approved` | `all`, paginated) with associated post `slug` and `title`, approve a pending comment, and delete any comment. `AdminDashboard.tsx` adds a **Comments** tab supporting filter switching, approve, and delete.
- **FR-12 Email Alerts:** On new guest pending comment (or edited comment returning to `pending`), `apps/api` queries the primary active admin user's email (falling back to `settings.email_from`) and sends a plain-text + HTML email via `get_email_sender(request)`. Exceptions from the email sender are logged and caught so comment persistence never fails due to email delivery issues.
- **FR-13 Cache Isolation:** All `/api/comments/*` and `/api/cms/comments/*` BFF responses set `Cache-Control: private, no-store` and are never cached by `apps/web/src/middleware.ts`.

## Edge Cases
- **Blocked cookies:** First `GET` issues the `HttpOnly` visitor cookie; if the browser drops cookies and attempts `POST`, `isNew` is still true on the BFF route, which rejects with `400` and the UI explains that cookies are required to comment.
- **Turnstile replay / retry:** Submitting an already-redeemed Turnstile token fails Siteverify (`403`); the UI resets the widget in `finally` after every request so the next click uses a fresh token without losing the draft comment text.
- **Post-approval spam edit:** Editing an approved guest comment immediately demotes it back to `pending` and decrements `comment_count` until re-approved.
- **Post unpublished or renamed:** Comments are keyed by `post_id`, surviving slug changes; unpublishing hides public comment endpoints (`404`) while preserving comments in D1 and admin moderation.
- **Comments closed while a reader has the page open:** Submitting returns `403` with a clear message and switches the form to the closed state without crashing.
- **Existing posts at migration time:** Migration `0004` defaults `comment_count = 0` and `comments_enabled = 1` for all existing rows.

## Non-Goals
- Reader user accounts, OAuth/social login, magic links, or Gravatar/avatar uploads for commenters.
- Threaded/nested replies, `@mentions`, or comment voting/reactions.
- Markdown, rich-text formatting, links auto-linking, or image/file attachments inside comments.
- Email notifications to commenters (e.g., "your comment was approved" or reply subscriptions).
- Editing another user's comment text from the admin UI (admin approves or deletes; admin does not rewrite reader words).

## Calls Made by the Assistant (Please Check)
1. **Sort order is newest first (`created_at DESC`)** on the flat list (you noted "newest or oldest first" — say if you prefer oldest-first chronological order instead).
2. **No reader email field on the comment form:** guests only enter **Display name** + **Comment** (avoids collecting/storing guest PII since email alerts go only to you, the admin).
3. **Editing an approved guest comment sends it back to `pending`:** prevents a commenter from getting a benign comment approved and later editing spam into it.
4. **Submitting visitor sees their own `pending` comment(s)** with a **Pending approval** badge (and can edit/delete them) while nobody else sees them until approved.
5. **Default limits:** `20` comments per page with **Load more**; body length `1–2000` chars, display name `1–80` chars; guest rate limit of **30s cooldown** between submissions and **10 comments/hour** per visitor.
6. **Signed-in admin comments auto-approve with an `Author` badge** (and remain usable even on posts where guest comments are closed, unless you prefer closing comments to hide the form for admin too).
