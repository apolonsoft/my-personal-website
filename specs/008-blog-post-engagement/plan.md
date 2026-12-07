# Implementation Plan: Blog Post Views, Likes & Dislikes

Spec: [spec.md](./spec.md) · Tasks: [tasks/index.md](./tasks/index.md)
Worktree: `/home/ahmad/projects/my-personal-website-blog-post-engagement` · Branch: `feat/blog-post-engagement`

## Architecture

```mermaid
sequenceDiagram
    participant B as Browser (PostEngagement island)
    participant W as apps/web /api/engagement/[slug]
    participant A as apps/api /api/posts/{slug}/engagement/*
    participant D as D1

    B->>W: POST (record view) — on mount
    W->>W: read/issue apolonsoft_vid cookie
    W->>A: POST /view + X-Visitor-Id, User-Agent, [Bearer admin]
    A->>A: hash visitor id (HMAC), skip if bot/admin
    A->>D: INSERT OR IGNORE post_views; recompute counters
    A-->>W: EngagementRead {counts, my_vote}
    W-->>B: 200 (Cache-Control: private, no-store) + Set-Cookie
    B->>W: PUT {vote: "like"|"dislike"|null}
    W->>A: PUT /vote (+ same headers; 400 if request had no cookie)
    A->>D: UPSERT/DELETE post_votes; recompute counters
    A-->>B: EngagementRead
```

- **Live counts (post page):** the island fetches via the uncached `/api/engagement/<slug>` route. Edge-cached post HTML stays cacheable.
- **List counts (`/blog/`) and admin editor:** read the `view_count` / `like_count` / `dislike_count` columns on `PostRead`. No extra calls. The list may be up to the edge-cache window stale (accepted in spec).
- **One round-trip on load:** recording a view returns current counts plus `my_vote`, so there's no separate GET endpoint. When the view isn't counted (bot, admin, already counted today), the response still carries counts.

## Data Model (migration `0003_post_engagement`)

| Change | Definition |
|---|---|
| `posts` + 3 columns | `view_count`, `like_count`, `dislike_count` — `INTEGER NOT NULL DEFAULT 0` |
| `post_views` (new) | `id` PK, `post_id` FK→`posts.id`, `visitor_hash VARCHAR(64)`, `view_date VARCHAR(10)` (`YYYY-MM-DD` UTC), `created_at`; **UNIQUE(`post_id`, `visitor_hash`, `view_date`)** |
| `post_votes` (new) | `id` PK, `post_id` FK→`posts.id` (indexed), `visitor_hash VARCHAR(64)`, `value SMALLINT` (`1` like / `-1` dislike), `created_at`, `updated_at`; **UNIQUE(`post_id`, `visitor_hash`)** |

**Consistency (FR-5) without transactions:** after any write, counters are recomputed from the rows in a single statement:
`UPDATE posts SET view_count=(SELECT COUNT(*) …), like_count=(SELECT COUNT(*) … value=1), dislike_count=(… value=-1) WHERE id=:id`.
A single statement is atomic in SQLite/D1, so the counters fix themselves if anything ever drifts. They can't go negative. The work per write is a handful of indexed counts, which is trivial at blog scale.

**Dedupe:** views use `INSERT OR IGNORE` and votes use `INSERT … ON CONFLICT(post_id, visitor_hash) DO UPDATE` (SQLAlchemy `sqlite.insert`). Both run as one statement on SQLite and D1, and both are safe when two requests race.

**Delete (FR-4):** D1 enforces foreign keys, so `delete_post` removes `post_views` / `post_votes` rows for the post before deleting the post itself.

## API Design (`apps/api`)

New router `src/routers/engagement.py`, prefix `/api/posts/{slug}/engagement`, tag `engagement`. All responses use `Cache-Control: private, no-store`.

| Method & path | Body | Behavior |
|---|---|---|
| `POST /view` | – | Requires a valid `X-Visitor-Id` (UUID) or returns `400`. Records a view unless the request is from a bot UA or an authenticated admin. Returns `EngagementRead`. |
| `PUT /vote` | `{"vote": "like" \| "dislike" \| null}` | Requires `X-Visitor-Id` or returns `400`. Upserts the vote, or deletes it when `null`. Returns `EngagementRead`. |

- `404` for an unknown slug or an unpublished post (FR-3).
- `EngagementRead = {view_count, like_count, dislike_count, my_vote: "like" | "dislike" | null}`.
- Logic lives in `src/engagement.py` (pure-ish service functions: `hash_visitor_id`, `is_bot_user_agent`, `record_view`, `set_vote`, `read_engagement`, `recompute_counts`), so the router stays thin and the rules can be unit-tested.
- Visitor hash = `HMAC-SHA256(settings.jwt_secret, "visitor:" + visitor_id)` hex. This reuses the existing secret, so no new config is needed. Rotating `JWT_SECRET` resets dedupe, which is acceptable.
- Bot check: an empty UA, or one matching `/bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit/i`.
- Admin check: the existing `is_admin_authenticated(request, credentials)`.

## Frontend Design (`apps/web`)

| Piece | File | Notes |
|---|---|---|
| Types | `src/lib/api.ts` | Add counts to `ApiPost`; add `ApiEngagement`. |
| Shared formatting | `src/lib/engagement.ts` | `formatCount` (`Intl.NumberFormat` compact), `formatCountLabel` (`"1,234 views"`), `nextVote(current, clicked)`. No server imports, so it's safe in the island. |
| Visitor cookie | `src/lib/visitor.ts` | `apolonsoft_vid`, `crypto.randomUUID()`, `httpOnly`, `secure` (non-DEV), `sameSite: "lax"`, `path: "/"`, 1 year. Returns `{ id, isNew }`. |
| Proxy route | `src/pages/api/engagement/[slug].ts` | `POST` → API `/view`; `PUT` → API `/vote` (`400` if the cookie was new). Forwards `X-Visitor-Id`, `User-Agent`, and `Authorization` from the session cookie when present. Not edge-cached, because `/api/*` isn't in `isCacheablePublicPath`. |
| Post data mapping | `src/lib/posts.ts` | `BlogPostData.stats = { views, likes, dislikes }`. |
| List counts | `src/components/PostMeta.astro` + `src/pages/blog/index.astro` | Optional `stats` prop rendered as `· 1.2k views · 34 likes · 2 dislikes`. |
| Island | `src/components/PostEngagement.tsx` | On mount, POST a view and render the counts plus Like/Dislike buttons (`aria-pressed`, inline SVG). Updates are optimistic and revert on failure. Buttons are disabled when the vote returns `400` (cookies blocked). |
| Mount | `src/layouts/BlogPost.astro` | `<PostEngagement slug={slug} client:load />` next to `PostMeta`. |
| Admin | `src/components/admin/PostEditorModal.tsx` | Read-only counts row when `post !== null`. |

## Affected Files

**Created:** `apps/api/src/engagement.py`, `apps/api/src/routers/engagement.py`, `apps/api/alembic/versions/0003_post_engagement.py`, `apps/api/migrations_d1/0003_post_engagement.sql`, `apps/api/tests/test_engagement_service.py`, `apps/api/tests/test_engagement_api.py`, `apps/web/src/lib/engagement.ts`, `apps/web/src/lib/visitor.ts`, `apps/web/src/pages/api/engagement/[slug].ts`, `apps/web/src/components/PostEngagement.tsx`.

**Modified:** `apps/api/src/routers/posts.py`, `apps/api/src/models.py`, `apps/api/src/main.py`, `apps/api/tests/test_posts.py`, `apps/web/src/lib/api.ts`, `apps/web/src/lib/posts.ts`, `apps/web/src/components/PostMeta.astro`, `apps/web/src/pages/blog/index.astro`, `apps/web/src/layouts/BlogPost.astro`, `apps/web/src/components/admin/PostEditorModal.tsx`.

## Preparatory Refactor
`list_posts` in `routers/posts.py` repeats every `PostRead` field twice: once in the `include_content=false` column projection and again when building `PostRead` by hand. Adding three counters would mean editing both lists. Task 01 derives both from one module-level column tuple, with **zero functional change**. It's verified by the existing tests.

## Testing Strategy
- **API (pytest, in-memory SQLite, existing fixtures):**
  - `test_engagement_service.py`: hashing is deterministic and differs per secret; bot detection; one view per visitor per day (a second call the same day is ignored, the next day is counted); like→dislike→null transitions keep counts exact; counters never go negative.
  - `test_engagement_api.py`: `404` for unknown and draft posts; `400` without or with a malformed `X-Visitor-Id`; bot UA and admin bearer aren't counted but still get counts; `my_vote` is reflected; `Cache-Control: private, no-store`.
  - `test_posts.py`: list (`include_content` true and false) and detail expose counters; deleting a post that has views and votes succeeds.
- **Migration:** `alembic upgrade head` on a temp SQLite DB, export the D1 SQL, then `npm run db:migrate:local` succeeds.
- **Web:** `npm run check` (astro build + `tsc` + wrangler dry-run). There's no JS test runner in the repo and none will be added (YAGNI). The final task does a manual check against `npm run dev`: like/dislike/toggle, reload persistence, counts on `/blog/` and in the admin editor, view not double-counted on reload.

## Non-Goals
As listed in the spec: no reader accounts, no strong anti-abuse, no analytics dashboards, no admin editing of counts, no home-page counts. Direct calls to the public API with made-up visitor IDs can inflate counts. That's the same trust level as clearing cookies, and it's accepted.

## Dependencies
No new packages. Uses the existing FastAPI, SQLModel/SQLAlchemy (`sqlalchemy.dialects.sqlite.insert`), Alembic, Astro, and React.
