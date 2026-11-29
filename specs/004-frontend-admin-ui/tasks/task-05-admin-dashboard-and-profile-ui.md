### Task 05: Blog Admin Dashboard & Profile Editor (/admin)
- [x] Completed

#### Full Description
Build the protected `/admin` Astro SSR page and its interactive React workspace (`AdminDashboard.tsx`, `PostEditorModal.tsx`, `ProfileEditor.tsx`) for managing blog posts (create, edit, publish/draft, Markdown preview, R2 hero image upload, delete) and viewing/editing the admin profile and R2 avatar.

#### Technical Instructions
1. Create `apps/web/src/components/admin/PostEditorModal.tsx`:
   - Props: `post: ApiPost | null`, `onClose: () => void`, `onSaved: (saved: ApiPost) => void`.
   - Fields: `title`, `slug` (auto-generated from `title` when creating, editable), `category`, `description`, `published` checkbox, `image_alt`, `hero_image_key` / `hero_image_url` with file upload button (`POST /api/cms/images`) + preview thumbnail, and `content` Markdown textarea with **Write / Preview** toggle (rendered via `marked` + `sanitize-html` or lightweight client preview).
   - Submits `POST /api/cms/posts` (new) or `PATCH /api/cms/posts/${post.slug}` (edit).
2. Create `apps/web/src/components/admin/ProfileEditor.tsx`:
   - Props: `initialProfile: AdminProfile`, `onUpdated: (profile: AdminProfile) => void`.
   - Fields: `full_name`, `email`, `headline`, `bio`, R2 avatar upload (`POST /api/cms/images`) + circular preview, and `social_links` (`github`, `twitter`, `linkedin`, `website`).
   - Saves via `PATCH /api/cms/profile`.
3. Create `apps/web/src/components/admin/AdminDashboard.tsx`:
   - Props: `initialPosts: ApiPost[]`, `initialProfile: AdminProfile`.
   - Top bar with user name/avatar, **Posts** / **Profile** tabs, and **Sign out** button (`POST /api/session/logout` -> `/login`).
   - **Posts** tab: **New post** button, table/list of posts showing title, category, `Published` (`bg-mint-wash`) / `Draft` (`bg-blush-tint`) badge, pub date, **Edit**, **View**, and **Delete** (with confirmation) actions.
   - **Profile** tab: renders `ProfileEditor`.
4. Create `apps/web/src/pages/admin/index.astro` (`export const prerender = false;`):
   - Calls `getAuthenticatedProfile(Astro.locals, Astro.cookies)`; if `null`, redirects to `/login`.
   - Fetches initial posts (`GET /api/posts?include_drafts=true` via `apiFetch` with Bearer token).
   - Renders `AdminDashboard` (`client:load`).

#### Files Touched
- **Created**:
  - `apps/web/src/components/admin/PostEditorModal.tsx`
  - `apps/web/src/components/admin/ProfileEditor.tsx`
  - `apps/web/src/components/admin/AdminDashboard.tsx`
  - `apps/web/src/pages/admin/index.astro`

#### Verification Strategy
```bash
ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp npm run check --workspace=apps/web
```

#### Prepared Git Commit
```text
feat(web): add protected /admin blog CMS dashboard and profile editor

- Add PostEditorModal.tsx with Markdown preview and R2 hero image upload
- Add ProfileEditor.tsx for editing bio, headline, social links, and R2 avatar
- Add AdminDashboard.tsx and protected /admin SSR page
```
