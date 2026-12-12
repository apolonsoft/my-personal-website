### Task 05: Comments service module & unit tests

- [x] Completed

**Description**
Create `apps/api/src/comments.py` encapsulating input normalization, per-visitor rate limiting, atomic `comment_count` recomputation, public/admin listing, guest/author creation, edit-to-pending demotion, deletion, approval, and HTML-escaped moderation alert email delivery, plus comprehensive unit tests in `apps/api/tests/test_comments_service.py`.

**Rationale**
Keeps business rules, sanitization/escaping, rate-limit logic, and counter invariants modular and unit-testable apart from HTTP transport (`plan.md` § API Design, mirroring `engagement.py`).

**Technical Instructions**
1. Create `apps/api/src/comments.py`:
   - Constants: `COOLDOWN_SECONDS = 30`, `HOURLY_LIMIT = 10`, `DEFAULT_PAGE_SIZE = 20`, `MAX_PAGE_SIZE = 50`, `AUTHOR_NAME_MAX = 80`, `BODY_MAX = 2000`.
   - Validation helpers raising `HTTPException(status_code=422, detail=...)`:
     - `normalize_author_name(raw: str) -> str`: strip, collapse internal runs of spaces/tabs if needed or check length `1..80`.
     - `normalize_comment_body(raw: str) -> str`: replace `\r\n` and `\r` with `\n`, collapse 3+ consecutive newlines (`\n{3,}`) to `\n\n`, strip leading/trailing whitespace, validate length `1..2000`.
   - `recompute_comment_count(session: Session, post_id: int) -> int`:
     - Execute atomic `UPDATE posts SET comment_count = (SELECT COUNT(id) FROM post_comments WHERE post_id = :post_id AND status = 'approved') WHERE id = :post_id`, then return the updated count.
   - `check_guest_rate_limit(session: Session, visitor_hash: str, now: datetime) -> None`:
     - Ensure naive UTC comparison safety (`now.replace(tzinfo=None)` if SQLite returns naive datetimes, or a helper `_as_utc(dt)`).
     - Query latest `created_at` for `visitor_hash`; if within `COOLDOWN_SECONDS`, raise `HTTPException(429, "Please wait before posting another comment.")`.
     - Count rows for `visitor_hash` with `created_at >= now - timedelta(hours=1)`; if `>= HOURLY_LIMIT`, raise `HTTPException(429, "Hourly comment limit reached. Please try again later.")`.
   - `to_comment_read(comment: PostComment, visitor_hash: Optional[str]) -> CommentRead`:
     - `is_mine = bool(not comment.is_author and visitor_hash is not None and comment.visitor_hash == visitor_hash)`
     - Never include `visitor_hash`.
   - `list_public_comments(...) -> CommentListResponse`:
     - Query `my_pending` when `offset == 0 and visitor_hash is not None` (`status == "pending"`, `visitor_hash == visitor_hash`, `is_author == False`, ordered `created_at DESC, id DESC`).
     - Query `approved` comments (`status == "approved"`) ordered `created_at DESC, id DESC` using `limit + 1` to compute `has_more` and `next_offset`.
   - `create_guest_comment(...) -> PostComment`: checks `post.comments_enabled` (`403` if False), checks rate limit (`429`), normalizes fields, inserts `status="pending"`, commits and refreshes.
   - `create_author_comment(...) -> PostComment`: normalizes `body`, uses `admin_user.full_name[:80]`, sets `is_author=True, status="approved", visitor_hash=None`, commits, recomputes `comment_count`, commits/refreshes.
   - `update_own_comment(...) -> tuple[PostComment, bool]`: checks `post.comments_enabled` (`403`), checks `not comment.is_author and visitor_hash == comment.visitor_hash` (`403`), normalizes `body`, sets `edited_at = now`, `updated_at = now`; if `comment.status == "approved"`, sets `comment.status = "pending"` and recomputes `comment_count`; returns `(comment, True)`.
   - `delete_comment_and_recompute(session: Session, comment: PostComment) -> None`: deletes row, recomputes `comment_count`, commits.
   - `list_admin_comments(...) -> AdminCommentListResponse`: joins `Post`, filters by `status` (`"pending"` | `"approved"` | `"all"`), computes `pending_count`, returns paginated `AdminCommentRead` items.
   - `approve_comment(session: Session, comment: PostComment) -> PostComment`: sets `status="approved"`, `updated_at=utcnow()` (keeps `edited_at` untouched), recomputes `comment_count`, commits and refreshes.
   - `async def send_moderation_alert(request: Request, session: Session, email_sender: EmailSender, post: Post, comment: PostComment) -> None`: resolves active admin email (query `User` where `is_active == True`, ordered by `id ASC`, fallback to `get_settings(request).email_from`), builds `EmailMessage` with `html.escape` on all dynamic values (`post.title`, `comment.author_name`, `comment.body`, `frontend_url`) and link to `{frontend_url}/admin`, and wraps `await email_sender.send(...)` in `try/except Exception` logging warnings without re-raising.
2. Create `apps/api/tests/test_comments_service.py` testing:
   - Author name & body normalization (newline collapsing, trimming, empty/oversized errors).
   - Rate-limit 30s cooldown & 10/hour cap (`429`).
   - `list_public_comments` (`my_pending` isolation per visitor, pagination `has_more` / `next_offset`, `is_mine` false for other visitors and for author comments).
   - `update_own_comment` demoting `approved` → `pending`, setting `edited_at`, and decrementing `comment_count`.
   - `approve_comment` leaving `edited_at` as `None` on unedited comments and incrementing `comment_count`.
   - `send_moderation_alert` HTML-escaping `<script>` payloads and swallowing sender exceptions gracefully.

**Files Touched**
- Created: `apps/api/src/comments.py`
- Created: `apps/api/tests/test_comments_service.py`

**Verification Strategy**
```bash
cd apps/api && uv run pytest -q
```
All unit tests in `test_comments_service.py` and existing tests pass.

**Prepared Git Commit**
```text
feat(api): add comments service with moderation, rate limits, and email alerts

- Implement normalization, D1 rate limits (30s cooldown, 10/hr), and atomic comment_count recomputation
- Support public pagination with caller-only pending items and edit-to-pending demotion
- Send HTML-escaped non-blocking admin moderation alert emails on pending comments
- Add unit tests in apps/api/tests/test_comments_service.py
- Verified: cd apps/api && uv run pytest -q
```
