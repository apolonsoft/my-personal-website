### Task 17: End-to-end local verification

- [x] Completed

**Description**
Verify the whole feature against the real local stack (Python Worker + local D1 + Astro dev), especially the D1 dialect paths that pytest's SQLite can't prove.

**Rationale**
Spec acceptance criteria; plan risk: `sqlite.insert(...).on_conflict_*` compiling under `sqlalchemy-cloudflare-d1`, and FK enforcement on delete.

**Technical Instructions**
1. `npm run db:migrate:local` → `0003` applied.
2. `npm run dev` (API on 8787 + web on 4321); `npm run seed:local` if no posts.
3. Checklist (record pass/fail in the task report):
   - [ ] Post page shows counts after load; first visit `view_count +1`, reload same day unchanged.
   - [ ] Like → highlighted, `+1`; click again → removed; Dislike after Like moves the count.
   - [ ] Reload keeps vote highlighted.
   - [ ] Browser with cookies blocked (or `curl` without cookie jar) → vote returns 400; UI shows "Enable cookies to vote." and disabled buttons.
   - [ ] Logged-in admin visiting a post: view not counted.
   - [ ] `curl -A "Googlebot" -c /tmp/c -X POST …/api/engagement/<slug>` → counts returned, `view_count` unchanged.
   - [ ] Draft post slug → 404 from `/api/engagement/<slug>`.
   - [ ] `/blog/` cards show counts (may lag up to edge cache window; in dev usually immediate).
   - [ ] Admin editor shows counts; deleting a post with views/votes succeeds (D1 FK).
   - [ ] `/api/engagement/*` responses have `Cache-Control: private, no-store`; post HTML still has the public SWR header and no `Set-Cookie`.
4. If any D1 failure appears in `wrangler dev` logs (e.g. dialect can't compile `ON CONFLICT`), fix inside `apps/api/src/engagement.py` using `text()` SQL per Task 04's note, rerun `uv run pytest -q`, and include that change in this task's commit.
5. Final: `cd apps/api && uv run pytest -q` and `npm run check` both green.

**Files Touched**
- None expected (only `apps/api/src/engagement.py` if a D1 compatibility fix is needed)

**Verification Strategy**
```bash
cd apps/api && uv run pytest -q
cd ../.. && npm run check
```
plus the manual checklist above.

**Prepared Git Commit** (only if a fix was needed)
```text
fix(api): use D1-compatible upsert SQL for engagement writes

- Replace dialect insert constructs with text() INSERT OR IGNORE /
  ON CONFLICT statements after wrangler dev verification
- Verified: uv run pytest -q, npm run check, manual E2E checklist
```
