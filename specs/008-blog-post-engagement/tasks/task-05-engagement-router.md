### Task 05: Engagement API router

- [x] Completed

**Description**
Expose `POST /api/posts/{slug}/engagement/view` and `PUT /api/posts/{slug}/engagement/vote`, and register the router in the app.

**Rationale**
Public HTTP surface for the island via the web proxy (spec FR-2, FR-3, US-3). Registration in `main.py` is a one-line include, kept in this task so the router is testable.

**Technical Instructions**
Write `apps/api/tests/test_engagement_api.py` first (use `client` fixture; create posts via existing admin helpers/pattern in `test_posts.py`; `VID = str(uuid4())`).

`apps/api/src/routers/engagement.py`:
1. `router = APIRouter(prefix="/api/posts/{slug}/engagement", tags=["engagement"])`; `_optional_bearer = HTTPBearer(auto_error=False)`; `PRIVATE_NO_STORE = "private, no-store"`.
2. `_get_published_post(session, slug) -> Post` → 404 `"Post not found"` when missing or `published is False`.
3. `_visitor_hash(request, x_visitor_id: str | None) -> str` → 400 `"Missing or invalid visitor id."` unless `VISITOR_ID_PATTERN` matches; returns `hash_visitor_id(get_settings(request).jwt_secret, x_visitor_id.lower())`. Read header via `x_visitor_id: Annotated[Optional[str], Header()] = None`.
4. `POST /view` → `response_model=EngagementRead`: resolve post + hash; if not `is_bot_user_agent(request.headers.get("user-agent"))` and not `is_admin_authenticated(request, credentials)`: `record_view(session, post.id, h, utcnow().date())`. Set `Cache-Control`; return `read_engagement(...)`.
5. `PUT /vote` with `payload: VoteRequest` → resolve post + hash; `set_vote(...)`; set header; return `read_engagement(...)`.
6. In `apps/api/src/main.py`, import `routers.engagement` alongside the others and `app.include_router(engagement_router.router)`, following the existing import/include style (paths don't overlap with the posts router, so order doesn't matter).

Tests (minimum):
- unknown slug → 404; draft post → 404 (both endpoints).
- missing / non-UUID `X-Visitor-Id` → 400.
- view with browser UA → `view_count == 1`; repeat → still 1; `Cache-Control == "private, no-store"`.
- view with `User-Agent: Googlebot` → 200, `view_count == 0`.
- view with admin bearer (`Authorization: Bearer test-admin-token`) → 200, `view_count == 0`.
- vote like → `like_count 1, my_vote "like"`; dislike → `(0,1,"dislike")`; `{"vote": null}` → `(0,0,None)`; invalid `{"vote": "love"}` → 422.
- after votes, `GET /api/posts/{slug}` reflects counters.

**Files Touched**
- Created: `apps/api/src/routers/engagement.py`
- Created: `apps/api/tests/test_engagement_api.py`
- Modified: `apps/api/src/main.py` (router registration only)

**Verification Strategy**
```bash
cd apps/api && uv run pytest -q
```

**Prepared Git Commit**
```text
feat(api): add public engagement endpoints for views and votes

- routers/engagement.py: POST /api/posts/{slug}/engagement/view and
  PUT /api/posts/{slug}/engagement/vote with X-Visitor-Id validation,
  bot/admin view exclusion, published-only 404s, private no-store caching
- main.py: register engagement router
- API tests for 400/404/422 paths, dedupe, vote transitions, counters on PostRead
- Verified: cd apps/api && uv run pytest -q
```
