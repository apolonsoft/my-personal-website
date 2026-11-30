### Task 14: Lesson 14 — Interactive React Islands & Admin UI

- [ ] Pending

#### Full Description
Branch from `lesson/13-blog-pages-and-markdown` into `lesson/14-react-islands-and-admin-ui` and teach Astro's zero-JS default, React components & `useState`, Astro Islands (`client:load`), session cookies/middleware, and the Admin CMS UI.

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-14-react-islands-and-admin-ui` from `lesson/13-blog-pages-and-markdown`.
2. Add `middleware.ts`, `lib/session.ts`, React components (`AuthForm.tsx`, `AdminDashboard.tsx`, `PostEditorModal.tsx`, `ProfileEditor.tsx`), and `/login`, `/onboarding`, `/admin`, `/api/*` routes.
3. Write `LESSON.md` and `lessons/14-react-islands-and-admin-ui.md` (≤ 750 words), verify, and commit.

#### Files Touched
- `../my-personal-website-lessons/lesson-14-react-islands-and-admin-ui/apps/web/src/middleware.ts` (Created)
- `../my-personal-website-lessons/lesson-14-react-islands-and-admin-ui/apps/web/src/lib/session.ts` (Created)
- `../my-personal-website-lessons/lesson-14-react-islands-and-admin-ui/apps/web/src/components/auth/AuthForm.tsx` (Created)
- `../my-personal-website-lessons/lesson-14-react-islands-and-admin-ui/apps/web/src/components/admin/AdminDashboard.tsx` (Created)
- `../my-personal-website-lessons/lesson-14-react-islands-and-admin-ui/apps/web/src/components/admin/PostEditorModal.tsx` (Created)
- `../my-personal-website-lessons/lesson-14-react-islands-and-admin-ui/apps/web/src/components/admin/ProfileEditor.tsx` (Created)
- `../my-personal-website-lessons/lesson-14-react-islands-and-admin-ui/LESSON.md` (Modified)
- `../my-personal-website-lessons/lesson-14-react-islands-and-admin-ui/lessons/14-react-islands-and-admin-ui.md` (Created)

#### Verification Strategy
```bash
wc -w ../my-personal-website-lessons/lesson-14-react-islands-and-admin-ui/LESSON.md && git -C ../my-personal-website-lessons/lesson-14-react-islands-and-admin-ui status
```

#### Prepared Git Commit
```text
docs(lesson-14): add React Islands, session middleware, and Admin UI lesson

- Add session middleware, AuthForm, and AdminDashboard React islands
- Write <= 5-minute Lesson 14 guide explaining React state and Astro Islands
- Verified worktree status and word count <= 750
```
