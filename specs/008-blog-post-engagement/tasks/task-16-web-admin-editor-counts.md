### Task 16: Read-only counts in admin editor

- [x] Completed

**Description**
Show views / likes / dislikes in `apps/web/src/components/admin/PostEditorModal.tsx` when editing an existing post.

**Rationale**
Spec US-5: author feedback inside the editor. Data already arrives on `ApiPost` (FR-6) — no extra fetch.

**Technical Instructions**
1. `import { formatCountLabel } from "../../lib/engagement";`
2. Near the modal heading, when `isEditing && post`, render:
   ```tsx
   <p className="mt-1 text-sm text-studio-ink/70" aria-label="Engagement">
   	{formatCountLabel(post.view_count ?? 0, "view")} · {formatCountLabel(post.like_count ?? 0, "like")} · {formatCountLabel(post.dislike_count ?? 0, "dislike")}
   </p>
   ```
3. Not part of the form state; never sent in the save payload. Hidden for new posts.

**Files Touched**
- Modified: `apps/web/src/components/admin/PostEditorModal.tsx`

**Verification Strategy**
```bash
npm run check
```
Manual: log in at `/login`, open `/admin`, edit a post → counts shown; "New post" → no counts row; saving a post doesn't change counts.

**Prepared Git Commit**
```text
feat(web): show read-only engagement counts in admin post editor

- PostEditorModal displays views/likes/dislikes for existing posts;
  hidden for new posts and excluded from the save payload
- Verified: npm run check + manual admin check
```
