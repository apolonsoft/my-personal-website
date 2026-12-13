### Task 12: `PostComments` React island & mount on `BlogPost.astro`

- [x] Completed

**Description**
Create `apps/web/src/components/PostComments.tsx` and mount it in `apps/web/src/layouts/BlogPost.astro` below the article body (and above the "Back to the blog" footer link).

**Rationale**
Delivers the reader-facing flat comment list, Turnstile + honeypot guest submission form, verified admin author form, self-service edit/delete controls, closed-comments notice, and `Load more` pagination (`spec.md` US-1..US-4, US-6).

**Technical Instructions**
1. Create `apps/web/src/components/PostComments.tsx`:
   - Props: `{ slug: string; initialCommentsEnabled?: boolean; turnstileSiteKey?: string }`.
   - On mount, `fetch("/api/comments/${encodeURIComponent(slug)}?limit=20&offset=0", { credentials: "same-origin" })`:
     - Populates `commentsEnabled`, `commentCount`, `isAdmin`, `adminName`, `myPending`, `items`, `hasMore`, `nextOffset`.
     - On network/HTTP error, show a quiet retry button without disrupting the article.
   - **Form state & submission:**
     - If `isAdmin`: show simplified form (no display name input, no Turnstile, note *"Commenting as Author (<adminName>)"*), submitting `{ body, as_admin: true }`. On `201`, prepend new approved comment to `items`, increment `commentCount`, clear `body`.
     - Else if `!commentsEnabled`: render *"Comments are closed on this post."* notice.
     - Else (guest):
       - Display name input (`maxLength={80}`, required), plain-text textarea (`maxLength={2000}`, required), and an off-screen/visually-hidden honeypot input (`name="website"`, `tabIndex={-1}`, `autoComplete="off"`, `aria-hidden="true"`).
       - Explicit Turnstile widget (`https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit`, `action: "comment"`): capture `widgetId`, store latest token in state on `callback`, clear on `expired-callback`/`error-callback`, and **always** call `window.turnstile?.reset(widgetId)` in `finally` after every submit attempt.
       - Preserve `authorName` and `body` when submission fails (`400`/`403`/`429`), and if server returns `403` indicating comments were closed, switch `commentsEnabled` to `false`.
       - On `201`, prepend returned pending comment to `myPending` and clear `body`.
   - **Comment rendering (plain text only):**
     - Render `myPending` first (with **Pending approval** badge), then `items`.
     - Each card displays `author_name`, **Author** badge when `is_author`, formatted date, `(edited)` label when `edited_at !== null`, and `<p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-studio-ink/90">{comment.body}</p>`.
     - When `comment.is_mine`: show **Edit** (if `commentsEnabled`) and **Delete** (with `window.confirm`) buttons. Inline edit saves via `PATCH /api/comments/${slug}/${comment.id}` (moving an approved comment back to `myPending` and decrementing `commentCount` if `status === "pending"`). Delete calls `DELETE /api/comments/${slug}/${comment.id}`.
   - **Pagination:** If `hasMore && nextOffset !== null`, render **Load more** button fetching `?limit=20&offset=${nextOffset}` and appending to `items`.
2. In `apps/web/src/layouts/BlogPost.astro`:
   - Import `PostComments` from `../components/PostComments`.
   - Add optional `commentsEnabled?: boolean;` to `Props` and resolve `turnstileSiteKey` from `Astro.locals?.runtime?.env?.PUBLIC_TURNSTILE_SITEKEY ?? import.meta.env.PUBLIC_TURNSTILE_SITEKEY ?? ""`.
   - Mount `{slug && <PostComments slug={slug} initialCommentsEnabled={commentsEnabled} turnstileSiteKey={turnstileSiteKey} client:load />}` in a `<section class="mx-auto mt-16 max-w-[42rem] border-t border-studio-ink/15 pt-10">` above the "Back to the blog" link.
   - Update `apps/web/src/pages/blog/[...slug].astro` if needed? Note `BlogPost` receives `{...post.data}` in `[...slug].astro`, which automatically passes `commentsEnabled` from `BlogPostData`!

**Files Touched**
- Created: `apps/web/src/components/PostComments.tsx`
- Modified: `apps/web/src/layouts/BlogPost.astro`

**Verification Strategy**
```bash
npm run check:web
```
Build, `tsc`, and `wrangler deploy --dry-run` succeed with 0 errors.

**Prepared Git Commit**
```text
feat(web): add PostComments island and mount on blog post layout

- Build PostComments React island with plain-text rendering, pagination, own-pending display, and self-service edit/delete
- Integrate explicit Turnstile widget (reset in finally), hidden honeypot, and admin Author form
- Mount PostComments in BlogPost.astro below article body
- Verified: npm run check:web
```
