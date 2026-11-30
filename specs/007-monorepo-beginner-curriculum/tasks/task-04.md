### Task 04: Lesson 04 — Running Python on Cloudflare Workers

- [ ] Pending

#### Full Description
Branch from `lesson/03-first-fastapi-endpoint` into `lesson/04-cloudflare-python-workers` and explain Cloudflare Workers, edge computing, `wrangler.jsonc`, and how the ASGI bridge lets FastAPI run on Cloudflare.

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-04-cloudflare-python-workers` from `lesson/03-first-fastapi-endpoint`.
2. Add `apps/api/wrangler.jsonc` (minimal Python Worker config) and update `apps/api/src/main.py` with the `Default(WorkerEntrypoint)` ASGI bridge.
3. Write `LESSON.md` and `lessons/04-cloudflare-python-workers.md` (≤ 750 words).
4. Verify `pytest` still passes and commit.

#### Files Touched
- `../my-personal-website-lessons/lesson-04-cloudflare-python-workers/apps/api/wrangler.jsonc` (Created)
- `../my-personal-website-lessons/lesson-04-cloudflare-python-workers/apps/api/src/main.py` (Modified)
- `../my-personal-website-lessons/lesson-04-cloudflare-python-workers/LESSON.md` (Modified)
- `../my-personal-website-lessons/lesson-04-cloudflare-python-workers/lessons/04-cloudflare-python-workers.md` (Created)

#### Verification Strategy
```bash
wc -w ../my-personal-website-lessons/lesson-04-cloudflare-python-workers/LESSON.md && cd ../my-personal-website-lessons/lesson-04-cloudflare-python-workers/apps/api && uv run pytest -v
```

#### Prepared Git Commit
```text
docs(lesson-04): add Cloudflare Python Workers lesson worktree

- Add wrangler.jsonc and WorkerEntrypoint ASGI adapter to main.py
- Write <= 5-minute Lesson 04 guide explaining Cloudflare Workers
- Verified pytest passes and word count <= 750
```
