### Task 04: Auth & Onboarding Pages (/onboarding, /login, /forgot-password, /reset-password)
- [x] Completed

#### Full Description
Build the reusable `AuthForm.tsx` React island and the four Astro SSR auth pages (`/onboarding`, `/login`, `/forgot-password`, `/reset-password`) styled in the site's `cream-paper` / `studio-ink` editorial aesthetic, without adding any admin/login links to the public header.

#### Technical Instructions
1. Create `apps/web/src/components/auth/AuthForm.tsx`:
   - Props: `mode: "onboarding" | "login" | "forgot-password" | "reset-password"`, `initialToken?: string`.
   - Handles loading state, inline validation, error banners (`bg-blush-tint/50 border-studio-ink/20`), and success banners (`bg-mint-wash/60`).
   - `onboarding`: `full_name`, `email`, `password`, optional `headline` -> `POST /api/session/onboarding` -> redirects to `/admin`.
   - `login`: `email`, `password` + "Forgot password?" link (`/forgot-password`) -> `POST /api/session/login` -> redirects to `/admin`.
   - `forgot-password`: `email` -> `POST /api/session/forgot-password` -> displays confirmation message + "Back to login" link.
   - `reset-password`: `new_password`, `confirm_password` (validates match & min 8 chars) -> `POST /api/session/reset-password` -> shows success + link to `/login`.
2. Create Astro SSR pages (`export const prerender = false;`):
   - `apps/web/src/pages/onboarding.astro`: if `await getOnboardingStatus(Astro.locals)` is `true`, redirect to `/login`; else render `AuthForm` (`mode="onboarding"`).
   - `apps/web/src/pages/login.astro`: if `!await getOnboardingStatus(Astro.locals)`, redirect to `/onboarding`; if `await getAuthenticatedProfile(Astro.locals, Astro.cookies)`, redirect to `/admin`; else render `AuthForm` (`mode="login"`).
   - `apps/web/src/pages/forgot-password.astro`: render `AuthForm` (`mode="forgot-password"`).
   - `apps/web/src/pages/reset-password.astro`: read `Astro.url.searchParams.get("token") ?? ""`, render `AuthForm` (`mode="reset-password"`).

#### Files Touched
- **Created**:
  - `apps/web/src/components/auth/AuthForm.tsx`
  - `apps/web/src/pages/onboarding.astro`
  - `apps/web/src/pages/login.astro`
  - `apps/web/src/pages/forgot-password.astro`
  - `apps/web/src/pages/reset-password.astro`

#### Verification Strategy
```bash
ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp npm run check --workspace=apps/web
```

#### Prepared Git Commit
```text
feat(web): add onboarding, login, forgot-password, and reset-password UI pages

- Add reusable AuthForm.tsx React island supporting all four auth flows
- Add SSR pages /onboarding, /login, /forgot-password, and /reset-password with onboarding/session redirects
```
