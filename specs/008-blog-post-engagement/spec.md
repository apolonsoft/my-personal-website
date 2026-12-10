# Feature Specification: Blog Post Views, Likes & Dislikes

## Overview
Readers can see how many times a blog post was viewed and how many likes/dislikes it has, and can cast one like or dislike per post. The goal is **social proof for readers** and **feedback for the author**. Work spans `apps/api` (FastAPI on Cloudflare Python Workers + D1) and `apps/web` (Astro SSR on Workers, `API` service binding).

All work happens in the worktree `/home/ahmad/projects/my-personal-website-blog-post-engagement` on branch `feat/blog-post-engagement`.

## Current State (relevant findings)
- No reader accounts exist; only the admin authenticates (JWT or `API_ADMIN_TOKEN`). All engagement is anonymous.
- `/blog/` and `/blog/<slug>/` are SSR pages cached at the edge (`apps/web/src/middleware.ts` + `lib/cache.ts`, `s-maxage=300, stale-while-revalidate=3600`). `GET /api/posts` is cached the same way. Anything rendered into cached HTML can be minutes stale.
- The browser cannot reach `apps/api` directly; it reaches it through `apps/web` routes under `/api/*` (e.g. `pages/api/cms/*`) that forward over the `API` binding.
- D1 schema is managed by `apps/api/migrations_d1/000N_*.sql` (+ Alembic mirror). Next is `0003`.

## Answered Clarifications
1. **Purpose:** social proof for readers + feedback for the author.
2. **Vote identity:** anonymous random visitor ID in a cookie; one vote per visitor per post; a visitor can switch like ↔ dislike or remove their vote. Clearing cookies allows re-voting (accepted).
3. **View definition:** one view per visitor, per post, per UTC day; obvious bots and the logged-in admin are not counted.
4. **Placement:** post page next to the date line (`PostMeta`), `/blog/` list cards, and the admin post editor. A small React island is acceptable.

## Approaches Considered
| Option | Summary | Trade-off |
|---|---|---|
| **A. D1 tables + denormalized counters (chosen)** | `post_views` and `post_votes` tables with unique constraints for dedupe; `view_count` / `like_count` / `dislike_count` columns on `posts` updated in the same D1 batch. | Uses existing stack and migrations; cheap reads for lists. Write per view (fine at personal-blog scale). |
| B. Durable Object per post | Strongly consistent in-memory counters. | New infra + binding for a low-traffic blog; overkill. |
| C. Workers Analytics Engine for views | Free high-volume view tracking. | Eventual, query-only via SQL API; can't dedupe per visitor or show live counts easily; splits storage. |

## User Stories & Acceptance Criteria

### US-1: Reader sees engagement on a post
- **Given** a published post at `/blog/<slug>/`,
- **When** the page loads,
- **Then** a React island next to the `PostMeta` date line shows view, like, and dislike counts fetched live (not from cached HTML), and the reader's own current vote (if any) is highlighted.
- Counts render as compact numbers (e.g. `1.2k`) with accessible labels (`aria-label="1,234 views"`).
- While loading or if the request fails, the island shows nothing disruptive (placeholder/omitted); the article still renders.

### US-2: Reader likes / dislikes a post
- **Given** a reader on a post page,
- **When** they click Like, Dislike, or click their active choice again,
- **Then** their vote becomes `like`, `dislike`, or is removed respectively; counts update immediately (optimistic) and reconcile with the server response; on failure the UI reverts and shows a short error.
- One vote per visitor per post is enforced server-side (DB unique constraint), not just in the UI.
- Buttons are real `<button>`s with `aria-pressed`, keyboard accessible.

### US-3: Views are counted once per visitor per day
- **Given** a reader opens a post,
- **When** the island mounts in the browser,
- **Then** it sends one view beacon; the server counts it only if no view exists for (post, visitor, UTC date).
- Requests whose `User-Agent` matches a basic bot pattern, and requests carrying a valid admin session, are not counted (but still receive counts).
- Because views are recorded from client JS, crawlers that don't execute JS are naturally excluded.

### US-4: Counts on the blog list
- **Given** a visitor on `/blog/`,
- **When** the list renders,
- **Then** each card shows views / likes / dislikes next to its `PostMeta` line, server-rendered from the post list data (no extra JS). These may be up to the edge-cache window stale — acceptable for a list.

### US-5: Admin sees engagement in the editor
- **Given** the admin opens an existing post in `PostEditorModal`,
- **Then** read-only view / like / dislike counts are displayed. They are not editable and are absent when creating a new post.

## Functional Requirements
- **FR-1 Visitor ID:** `apps/web` issues an opaque random visitor ID cookie (`HttpOnly`, `Secure`, `SameSite=Lax`, ~1 year) on the first engagement request that lacks one. The cookie is never set on cached HTML responses. The API stores only a keyed hash of the ID (HMAC with a server secret), never the raw value.
- **FR-2 Public engagement endpoints (uncached, `Cache-Control: private, no-store`):**
  - get counts + the caller's vote for a post,
  - record a view for a post,
  - set/clear the caller's vote for a post (`like` | `dislike` | none).
  Exact paths and payloads are defined in `plan.md`.
- **FR-3 Published only:** engagement endpoints return `404` for unknown or unpublished (draft) posts.
- **FR-4 Durable identity:** engagement is keyed by `post_id`, so counts survive slug renames; deleting a post deletes its engagement rows.
- **FR-5 Consistency:** counter columns never go negative and always equal the underlying rows after any single operation (row change + counter change in one D1 batch).
- **FR-6 Post payloads:** `PostRead` (and the `include_content=false` list) expose `view_count`, `like_count`, `dislike_count` so the list and admin editor need no extra calls.
- **FR-7 Vote without cookie:** a vote request with no visitor cookie is rejected (`400`) after the cookie is issued, so blocked-cookie browsers cannot inflate counts by voting repeatedly; the UI shows the buttons disabled with a hint in that case.

## Edge Cases
- Double-click / rapid toggling: last write wins; DB uniqueness prevents duplicate votes.
- Same visitor in two tabs: both converge after the next server response.
- Post unpublished after visitors engaged: counts retained, endpoints return `404` until republished.
- Day boundary: a visitor reading across midnight UTC may count twice — accepted.
- Existing posts get `0` for all counters via migration defaults.

## Non-Goals
- Reader accounts, login-to-vote, or comments.
- Strong anti-abuse (IP/fingerprint tracking, CAPTCHA, rate limiting beyond Cloudflare WAF).
- Analytics dashboards, time-series charts, or "most viewed" sorting.
- Editing or resetting counts from the admin UI.
- Showing counts on the home page.

## Calls Made by the Assistant (please check)
1. **Dislike counts are public** alongside likes and views (you chose all three on public pages). Say if dislikes should be admin-only.
2. **List counts are server-rendered and may be a few minutes stale**; only the post page is live. Avoids JS on `/blog/`.
3. **Views are recorded by a client beacon**, not during SSR — required because post HTML is edge-cached (SSR wouldn't run on cache hits).
4. **Visitor ID is hashed before storage** and the cookie is `HttpOnly` (the browser JS never reads it).
5. **Counters are stored on `posts`** (denormalized) for cheap list reads.
