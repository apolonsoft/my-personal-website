### Task 13: Comment count & `comments_enabled` toggle in `PostEditorModal`

- [x] Completed

**Description**
Update `apps/web/src/components/admin/PostEditorModal.tsx` to display the read-only approved comment count on existing posts and provide an **Allow reader comments** checkbox (`comments_enabled`) for both new and existing posts.

**Rationale**
Fulfills `spec.md` US-6 (per-post toggle to open/close comments and read-only comment count alongside views/likes/dislikes in the admin editor).

**Technical Instructions**
1. In `apps/web/src/components/admin/PostEditorModal.tsx`:
   - Add state `const [commentsEnabled, setCommentsEnabled] = useState(post?.comments_enabled ?? true);`.
   - Include `comments_enabled: commentsEnabled` in the `payload` object inside `handleSubmit`.
   - In the existing stats `<p aria-label="Engagement">` block (shown when `isEditing && post`), append:
     ```tsx
     {" · "}
     {formatCountLabel(post.comment_count ?? 0, "comment")}
     ```
   - Next to the `Published (visible on blog)` checkbox row, add an **Allow reader comments** checkbox bound to `commentsEnabled` / `setCommentsEnabled`.

**Files Touched**
- Modified: `apps/web/src/components/admin/PostEditorModal.tsx`

**Verification Strategy**
```bash
npm run check:web
```
Build, `tsc`, and `wrangler deploy --dry-run` succeed with 0 errors.

**Prepared Git Commit**
```text
feat(web): add comment count and allow-comments toggle in PostEditorModal

- Display read-only comment_count in PostEditorModal engagement summary
- Add Allow reader comments checkbox persisted via comments_enabled payload field
- Verified: npm run check:web
```
