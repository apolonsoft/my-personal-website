### Task 04: Engagement service module

- [x] Completed

**Description**
Implement the engagement rules as plain functions in `apps/api/src/engagement.py`, unit-tested against in-memory SQLite. No HTTP.

**Rationale**
Keeps the router thin and makes dedupe/count rules testable in isolation (spec US-2, US-3, FR-1, FR-5).

**Technical Instructions**
Write tests first (`apps/api/tests/test_engagement_service.py`, using the `session` fixture and a helper that inserts a published `Post`), then implement:

1. `VISITOR_ID_PATTERN = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.I)`
2. `hash_visitor_id(secret: str, visitor_id: str) -> str` → `hmac.new(secret.encode(), f"visitor:{visitor_id}".encode(), hashlib.sha256).hexdigest()`.
3. `_BOT_PATTERN = re.compile(r"bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit", re.I)`; `is_bot_user_agent(ua: str | None) -> bool` → `True` when empty/None or matching.
4. `recompute_counts(session, post_id) -> None`: one `session.execute(update(Post).where(Post.id == post_id).values(view_count=<scalar count subquery on PostView>, like_count=<count PostVote value==1>, dislike_count=<count value==-1>))`.
5. `record_view(session, post_id, visitor_hash, today: date) -> None`: `sqlite.insert(PostView).values(post_id=…, visitor_hash=…, view_date=today.isoformat(), created_at=utcnow()).on_conflict_do_nothing(index_elements=["post_id", "visitor_hash", "view_date"])`; execute; `recompute_counts`; `session.commit()`.
6. `set_vote(session, post_id, visitor_hash, vote: VoteValue | None) -> None`: if `None` → `delete(PostVote).where(...)`; else `sqlite.insert(PostVote).values(..., value=1 if vote == "like" else -1).on_conflict_do_update(index_elements=["post_id", "visitor_hash"], set_={"value": …, "updated_at": utcnow()})`; then `recompute_counts`; `commit`.
7. `read_engagement(session, post_id, visitor_hash: str | None) -> EngagementRead`: select the three counters for the post; look up the visitor's vote → `"like"`/`"dislike"`/`None`.

Tests (minimum):
- hash deterministic for same input; differs for different secret or id; 64 hex chars.
- bot detection: `Googlebot/2.1` → True, `""`/`None` → True, normal Chrome UA → False.
- same visitor same day twice → `view_count == 1`; next day → 2; different visitor same day → 2.
- vote like → (1,0); switch to dislike → (0,1); `None` → (0,0); repeating `None` stays (0,0); two visitors liking → 2.
- `read_engagement` returns `my_vote` for that visitor and `None` for another / for `visitor_hash=None`.

> If later D1 testing (Task 17) shows the D1 dialect can't compile `sqlite.insert(...).on_conflict_*`, swap to `session.execute(text("INSERT OR IGNORE …"))` / `text("INSERT … ON CONFLICT(post_id, visitor_hash) DO UPDATE …")` — keep the same function signatures.

**Files Touched**
- Created: `apps/api/src/engagement.py`
- Created: `apps/api/tests/test_engagement_service.py`

**Verification Strategy**
```bash
cd apps/api && uv run pytest -q tests/test_engagement_service.py && uv run pytest -q
```

**Prepared Git Commit**
```text
feat(api): add engagement service for views and votes

- engagement.py: HMAC visitor hashing, bot UA detection, idempotent
  per-day view recording (INSERT OR IGNORE), vote upsert/delete, and
  self-healing counter recompute from rows
- read_engagement returns counters plus the caller's vote
- Unit tests for dedupe, vote transitions, non-negative counts, hashing
- Verified: cd apps/api && uv run pytest -q
```
