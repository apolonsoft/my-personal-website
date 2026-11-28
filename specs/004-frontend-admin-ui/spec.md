# Feature Specification: Frontend Auth, Profile & Blog Admin UI (`apps/web`)

## Overview & Problem Statement
The `apps/api` backend now exposes onboarding, login, forgot/reset password, profile view/edit, blog posts CRUD, and R2 image upload/delivery endpoints. `apps/web` currently only renders public blog pages and has no browser UI or authenticated session layer for managing content or user profile settings.

This feature adds a complete, Astro SSR + React BFF (Backend-for-Frontend) UI in `apps/web`:
- **HttpOnly Cookie Session & BFF Proxy**: Browser communicates only with same-origin `/api/session/*` and `/api/cms/*` SSR routes in `apps/web`, which forward requests to `apps/api` via the `env.API` Cloudflare Service Binding (or `http://127.0.0.1:8787` in local dev).
- **Onboarding & Auth Pages**: `/onboarding`, `/login`, `/forgot-password`, `/reset-password`.
- **Protected Admin Dashboard (`/admin`)**: Blog posts manager (create, edit, publish/draft, Markdown + live preview, R2 hero image upload, delete) and Profile editor (`full_name`, `email`, `headline`, `bio`, R2 avatar upload, `social_links`).

## Answered Clarifications
1. **Scope:** All pages — Login, Onboarding, Forgot/Reset Password, Profile Editor, and Blog Admin Dashboard.
2. **Session & API transport:** Astro SSR BFF proxy routes with `HttpOnly` cookie (`apolonsoft_session`) so JWTs are never stored in `localStorage`.
3. **Navigation:** Keep public `Header.astro` clean (no admin/login link in main nav); access via `/admin` (redirects to `/login` or `/onboarding` as appropriate).

## User Stories & Acceptance Criteria
- **US1 (One-Time Onboarding):** Visiting `/onboarding` (or `/login` when 0 users exist) lets the owner create the initial admin user, sets the `HttpOnly` session cookie, and redirects to `/admin`. Once initialized, `/onboarding` redirects to `/login`.
- **US2 (Login & Sign Out):** `/login` authenticates with email/password via `/api/session/login`, sets the `HttpOnly` session cookie, and redirects to `/admin`. Signing out clears the cookie and redirects to `/login`.
- **US3 (Forgot & Reset Password):** `/forgot-password` submits the email to `/api/session/forgot-password` and shows a confirmation state. `/reset-password?token=...` submits the new password to `/api/session/reset-password` and links to `/login`.
- **US4 (Blog Admin Dashboard):** `/admin` (protected SSR) lists all published and draft posts, allows creating/editing posts with Markdown + live preview + R2 hero image upload, toggling `published`, and deleting posts.
- **US5 (Profile Editor):** `/admin` Profile tab allows viewing and updating `full_name`, `email`, `headline`, `bio`, R2-backed `avatar_key`, and `social_links`.
- **US6 (Same-Origin R2 Image Delivery):** `GET /api/images/[...key]` in `apps/web` streams images from `apps/api` via `env.API` so `/api/images/...` URLs work on `www.apolonsoft.dev` without CORS or a separate API domain.

## Non-Goals
- Adding admin/login links to the public header or footer.
- Multi-user RBAC or rich-text WYSIWYG editing.
- Modifying `apps/api` backend endpoints.
