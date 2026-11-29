### Task 03: CMS & Profile BFF Proxy Routes (/api/cms/*)
- [x] Completed

#### Full Description
Create the authenticated Astro SSR BFF proxy endpoints under `apps/web/src/pages/api/cms/` for blog posts (`GET`/`POST` `/api/cms/posts`, `PATCH`/`DELETE` `/api/cms/posts/[slug]`), R2 image uploads (`POST` `/api/cms/images`), and profile view/edit (`GET`/`PATCH` `/api/cms/profile`).

#### Technical Instructions
1. Every route sets `export const prerender = false;` and reads `token = getSessionToken(cookies)` (returning `401` immediately if missing).
2. `apps/web/src/pages/api/cms/posts.ts`:
   - `GET`: forwards `GET /api/posts?include_drafts=true` with `Authorization: Bearer <token>`.
   - `POST`: forwards JSON body to `POST /api/posts` with `Authorization: Bearer <token>`.
3. `apps/web/src/pages/api/cms/posts/[slug].ts`:
   - `PATCH`: forwards JSON body to `PATCH /api/posts/${slug}` with `Authorization: Bearer <token>`.
   - `DELETE`: forwards `DELETE /api/posts/${slug}` with `Authorization: Bearer <token>` (returning `204` cleanly).
4. `apps/web/src/pages/api/cms/images.ts`:
   - `POST`: reads `await request.formData()` and forwards `FormData` to `POST /api/images` with `Authorization: Bearer <token>`.
5. `apps/web/src/pages/api/cms/profile.ts`:
   - `GET`: forwards `GET /api/profile/me` with `Authorization: Bearer <token>`.
   - `PATCH`: forwards JSON body to `PATCH /api/profile/me` with `Authorization: Bearer <token>`.

#### Files Touched
- **Created**:
  - `apps/web/src/pages/api/cms/posts.ts`
  - `apps/web/src/pages/api/cms/posts/[slug].ts`
  - `apps/web/src/pages/api/cms/images.ts`
  - `apps/web/src/pages/api/cms/profile.ts`

#### Verification Strategy
```bash
ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp npm run check --workspace=apps/web
```

#### Prepared Git Commit
```text
feat(web): add authenticated CMS and profile BFF proxy routes

- Add /api/cms/posts, /api/cms/posts/[slug], /api/cms/images, and /api/cms/profile
- Attach Bearer JWT from HttpOnly session cookie to all upstream FastAPI requests
```
