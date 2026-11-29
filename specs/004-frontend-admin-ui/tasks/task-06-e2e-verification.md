### Task 06: End-to-End Local Verification & Walkthrough
- [x] Completed

#### Full Description
Verify the complete frontend + backend flow locally in the `feat/frontend-admin-ui` worktree: run `pytest`, `npm run check --workspace=apps/web`, start `npm run dev`, test onboarding/login, post creation with R2 image upload, profile editing, password reset, and sign-out, and document the results.

#### Technical Instructions
1. Run `cd apps/api && uv run pytest -v` and `ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp npm run check --workspace=apps/web`.
2. Start local dev servers (`npm run dev` or `pywrangler dev` + `astro dev`) and verify:
   - `GET /login` redirects/renders cleanly.
   - `POST /api/session/login` sets `HttpOnly` `apolonsoft_session` cookie.
   - `GET /admin` renders authenticated dashboard.
   - `POST /api/cms/images` + `POST /api/cms/posts` + `GET /api/images/...` work end-to-end.
   - `PATCH /api/cms/profile` updates profile.
   - `POST /api/session/logout` clears cookie.

#### Files Touched
- None (verification & documentation only).

#### Verification Strategy
```bash
cd apps/api && uv run pytest -v && cd ../.. && ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp npm run check --workspace=apps/web
```

#### Prepared Git Commit
```text
docs(web): verify frontend admin and auth UI end-to-end
```
