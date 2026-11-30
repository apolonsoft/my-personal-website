# Task 01: Backend API Payload Projection & Cache Headers

- [x] Completed

## Full Description
Add `include_content: bool = True` to `GET /api/posts` so list endpoints can omit full Markdown bodies, add SWR `Cache-Control` headers on public post endpoints (`private, no-store` on draft/admin responses), and add `ETag` + `If-None-Match` (`304 Not Modified`) on `GET /api/images/{key}`.

## Technical Instructions
1. In `apps/api/src/routers/posts.py`, add `response: Response` and `include_content: bool = True` to `list_posts`. When `include_content=False`, use `sqlalchemy.orm.defer(Post.content)` and construct `PostRead` with `content=""`.
2. Set `response.headers["Cache-Control"] = "public, max-age=0, s-maxage=300, stale-while-revalidate=3600"` for public `list_posts` and `get_post` calls, and `"private, no-store"` when `include_drafts=True` or `not post.published`.
3. In `apps/api/src/routers/images.py`, compute a deterministic weak `ETag` in `get_image`, return `304 Not Modified` if `request.headers.get("if-none-match") == etag`, and include `ETag` on `200` responses.
4. Add unit/integration tests in `apps/api/tests/test_posts.py` and `apps/api/tests/test_images.py`.

## Files Touched
- `apps/api/src/routers/posts.py`
- `apps/api/src/routers/images.py`
- `apps/api/tests/test_posts.py`
- `apps/api/tests/test_images.py`

## Verification Strategy
```bash
uv run --project /home/ahmad/projects/my-personal-website-perf-seo/apps/api pytest /home/ahmad/projects/my-personal-website-perf-seo/apps/api/tests -v
```
