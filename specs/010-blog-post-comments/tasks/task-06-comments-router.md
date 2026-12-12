### Task 06: Comments API router & integration tests

- [x] Completed

**Description**
Create `apps/api/src/routers/comments.py` exposing public per-post comment endpoints and admin moderation endpoints, mount it in `apps/api/src/main.py`, and add full API integration tests in `apps/api/tests/test_comments_api.py`.

**Rationale**
Exposes the HTTP contract consumed by the `apps/web` BFF routes while enforcing authentication, visitor cookie hashing, honeypot validation, `comments_enabled`, ownership boundaries, and `Cache-Control: private, no-store` (`spec.md` FR-1..FR-13).

**Technical Instructions**
1. Create `apps/api/src/routers/comments.py`:
   - Configure two routers or a single `APIRouter(tags=["comments"])` with routes:
     - `GET /api/posts/{slug}/comments` → `CommentListResponse`:
       - Fetches published post (`404` if missing/draft).
       - Reads optional `X-Visitor-Id` (`_optional_visitor_hash`: if provided and invalid UUID → `400`; if omitted → `None`).
       - Checks optional `Authorization` via `is_admin_authenticated`; if valid JWT with `sub`, looks up active `User.full_name` (or falls back to first active admin user's `full_name` for `API_ADMIN_TOKEN`).
       - Sets `Cache-Control: private, no-store`.
     - `POST /api/posts/{slug}/comments` (`status_code=201`) → `CommentRead`:
       - Fetches published post (`404` if missing/draft).
       - Reads optional `X-Comment-As` header. If `x_comment_as == "admin"`: require valid admin auth (`401` if invalid/missing) and resolve `User` (via JWT `sub` or primary active admin for `API_ADMIN_TOKEN`), call `create_author_comment`, return `201` (no email alert).
       - Otherwise (guest path): reject non-empty `payload.website.strip()` (`400`), require valid `X-Visitor-Id` (`400`), call `create_guest_comment`, await `send_moderation_alert`, return `201`.
       - Always set `Cache-Control: private, no-store`.
     - `PATCH /api/posts/{slug}/comments/{comment_id}` → `CommentRead`:
       - Fetches published post (`404`), valid `X-Visitor-Id` (`400`), and `PostComment` matching `id == comment_id` and `post_id == post.id` (`404`).
       - Calls `update_own_comment`; awaits `send_moderation_alert`; sets `Cache-Control: private, no-store`.
     - `DELETE /api/posts/{slug}/comments/{comment_id}` (`status_code=204`):
       - Fetches published post (`404`), valid `X-Visitor-Id` (`400`), and `PostComment` (`404`).
       - Verifies `not comment.is_author and comment.visitor_hash == visitor_hash` (`403` otherwise); allowed even when `post.comments_enabled == False`.
       - Calls `delete_comment_and_recompute`; sets `Cache-Control: private, no-store`.
     - `GET /api/comments` (`Depends(require_admin)`) → `AdminCommentListResponse` (`status: Literal["pending", "approved", "all"] = "pending"`, `limit: int = Query(50, ge=1, le=100)`, `offset: int = Query(0, ge=0)`).
     - `POST /api/comments/{comment_id}/approve` (`Depends(require_admin)`) → `AdminCommentRead` (`404` if missing).
     - `DELETE /api/comments/{comment_id}` (`Depends(require_admin)`, `status_code=204`) (`404` if missing).
2. Register `comments.router` in `apps/api/src/main.py` (`from routers import auth as auth_router, comments, engagement, health, images, posts, profile` + `application.include_router(comments.router)`).
3. Create `apps/api/tests/test_comments_api.py` covering:
   - `404` on unknown/draft posts; `400` on missing/bad `X-Visitor-Id` and non-empty honeypot; `401` on `X-Comment-As: admin` without valid token.
   - Guest submission enters `pending`, sends escaped email via `InMemoryEmailSender`, is visible only to creator (`my_pending`), increments `comment_count` only after admin `POST /api/comments/{id}/approve`.
   - `429` on cooldown and hourly limit.
   - Visitor `PATCH` (including demotion of approved comment back to `pending` + alert email) and `DELETE` (including on closed post), plus `403` when another visitor tries to edit/delete or edit an author comment.
   - `comments_enabled=False` blocks guest `POST`/`PATCH` (`403`) while allowing `GET`, own `DELETE`, and admin `POST`.
   - Admin moderation queue filtering (`pending`, `approved`, `all`), `pending_count`, `approve`, `delete`, and `Cache-Control: private, no-store` on every response.

**Files Touched**
- Created: `apps/api/src/routers/comments.py`
- Modified: `apps/api/src/main.py`
- Created: `apps/api/tests/test_comments_api.py`

**Verification Strategy**
```bash
cd apps/api && uv run pytest -q
```
All unit and API integration tests pass.

**Prepared Git Commit**
```text
feat(api): expose public and admin comments endpoints

- Add apps/api/src/routers/comments.py for public post comments and admin moderation
- Register comments.router in apps/api/src/main.py
- Enforce X-Visitor-Id, honeypot, strict X-Comment-As admin auth, rate limits, and private no-store headers
- Add end-to-end API tests in apps/api/tests/test_comments_api.py
- Verified: cd apps/api && uv run pytest -q
```
