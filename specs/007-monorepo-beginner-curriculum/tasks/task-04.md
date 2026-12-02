### Task 04: Lesson 04 — Running Python on Cloudflare Workers

- [x] Completed

#### Full Description
Create the `lesson/04-cloudflare-python-workers` worktree branched from `main` and add `lessons/04-cloudflare-python-workers.md` explaining Cloudflare Workers, edge computing, `wrangler.jsonc`, `WorkerEntrypoint`, and the `asgi.fetch()` bridge to FastAPI in ≤ 5 minutes.

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-04-cloudflare-python-workers` on branch `lesson/04-cloudflare-python-workers` from `main`.
2. Write `lessons/04-cloudflare-python-workers.md` (≤ 750 words, with a 1-minute "Try It Yourself" check inspecting `wrangler.jsonc` and `src/main.py`).
3. Commit `lessons/04-cloudflare-python-workers.md` on `lesson/04-cloudflare-python-workers`.

#### Files Touched
- `../my-personal-website-lessons/lesson-04-cloudflare-python-workers/lessons/04-cloudflare-python-workers.md` (Created)

#### Verification Strategy
```bash
git worktree list && wc -w ../my-personal-website-lessons/lesson-04-cloudflare-python-workers/lessons/04-cloudflare-python-workers.md && git diff --stat main...lesson/04-cloudflare-python-workers
```

#### Prepared Git Commit
```text
docs(lesson-04): add Cloudflare Python Workers lesson

- Write <= 5-minute Lesson 04 guide explaining edge Workers, wrangler.jsonc, and asgi.fetch
- Branch lesson/04-cloudflare-python-workers from main for clean PR merging
- Verified worktree, PR diff vs main, and word count <= 750
```
