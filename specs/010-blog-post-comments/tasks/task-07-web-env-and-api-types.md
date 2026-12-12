### Task 07: Web environment bindings & TypeScript API types

- [x] Completed

**Description**
Declare Turnstile environment variables on `Env` in `apps/web/src/env.d.ts` and add comment fields/interfaces to `apps/web/src/lib/api.ts`.

**Rationale**
Provides compile-time type safety for Turnstile configuration and API JSON contracts across all BFF routes, Astro pages, and React components (`plan.md` § Frontend & BFF Design).

**Technical Instructions**
1. In `apps/web/src/env.d.ts`, add optional fields to `interface Env`:
   ```ts
   PUBLIC_TURNSTILE_SITEKEY?: string;
   TURNSTILE_SECRET?: string;
   TURNSTILE_HOSTNAMES?: string;
   TURNSTILE_SITEVERIFY_URL?: string;
   ```
2. In `apps/web/src/lib/api.ts`:
   - Add `comment_count: number;` and `comments_enabled: boolean;` to `ApiPost`.
   - Export comment interfaces:
     ```ts
     export type ApiCommentStatus = "pending" | "approved";

     export interface ApiComment {
     	id: number;
     	post_id: number;
     	author_name: string;
     	body: string;
     	is_author: boolean;
     	status: ApiCommentStatus;
     	is_mine: boolean;
     	created_at: string;
     	updated_at: string;
     	edited_at: string | null;
     }

     export interface ApiCommentList {
     	comments_enabled: boolean;
     	comment_count: number;
     	is_admin: boolean;
     	admin_name: string | null;
     	my_pending: ApiComment[];
     	items: ApiComment[];
     	has_more: boolean;
     	next_offset: number | null;
     }

     export interface ApiAdminComment {
     	id: number;
     	post_id: number;
     	post_slug: string;
     	post_title: string;
     	author_name: string;
     	body: string;
     	is_author: boolean;
     	status: ApiCommentStatus;
     	created_at: string;
     	updated_at: string;
     	edited_at: string | null;
     }

     export interface ApiAdminCommentList {
     	pending_count: number;
     	items: ApiAdminComment[];
     	has_more: boolean;
     	next_offset: number | null;
     }
     ```

**Files Touched**
- Modified: `apps/web/src/env.d.ts`
- Modified: `apps/web/src/lib/api.ts`

**Verification Strategy**
```bash
npm run check:web
```
Build, `tsc`, and `wrangler deploy --dry-run` succeed with 0 errors.

**Prepared Git Commit**
```text
feat(web): add Turnstile env bindings and comment API types

- Declare PUBLIC_TURNSTILE_SITEKEY, TURNSTILE_SECRET, TURNSTILE_HOSTNAMES, and TURNSTILE_SITEVERIFY_URL in env.d.ts
- Add comment_count and comments_enabled to ApiPost and export comment response types in api.ts
- Verified: npm run check:web
```
