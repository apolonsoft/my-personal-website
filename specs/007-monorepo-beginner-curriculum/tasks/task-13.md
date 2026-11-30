### Task 13: Lesson 13 — Rendering Blog Pages & Safe Markdown

- [ ] Pending

#### Full Description
Branch from `lesson/12-service-bindings-and-dev-workflow` into `lesson/13-blog-pages-and-markdown` and teach Astro dynamic routes (`[...slug].astro`), converting Markdown to HTML (`marked`), and preventing XSS with `sanitize-html`.

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-13-blog-pages-and-markdown` from `lesson/12-service-bindings-and-dev-workflow`.
2. Add `apps/web/src/layouts/BlogPost.astro`, `apps/web/src/components/FormattedDate.astro`, `PostMeta.astro`, `apps/web/src/pages/blog/index.astro`, and `apps/web/src/pages/blog/[...slug].astro`.
3. Write `LESSON.md` and `lessons/13-blog-pages-and-markdown.md` (≤ 750 words), verify, and commit.

#### Files Touched
- `../my-personal-website-lessons/lesson-13-blog-pages-and-markdown/apps/web/src/layouts/BlogPost.astro` (Created)
- `../my-personal-website-lessons/lesson-13-blog-pages-and-markdown/apps/web/src/components/FormattedDate.astro` (Created)
- `../my-personal-website-lessons/lesson-13-blog-pages-and-markdown/apps/web/src/components/PostMeta.astro` (Created)
- `../my-personal-website-lessons/lesson-13-blog-pages-and-markdown/apps/web/src/pages/blog/index.astro` (Created)
- `../my-personal-website-lessons/lesson-13-blog-pages-and-markdown/apps/web/src/pages/blog/[...slug].astro` (Created)
- `../my-personal-website-lessons/lesson-13-blog-pages-and-markdown/LESSON.md` (Modified)
- `../my-personal-website-lessons/lesson-13-blog-pages-and-markdown/lessons/13-blog-pages-and-markdown.md` (Created)

#### Verification Strategy
```bash
wc -w ../my-personal-website-lessons/lesson-13-blog-pages-and-markdown/LESSON.md && git -C ../my-personal-website-lessons/lesson-13-blog-pages-and-markdown status
```

#### Prepared Git Commit
```text
docs(lesson-13): add blog pages and safe Markdown rendering lesson

- Add BlogPost layout, blog index, and [...slug] route with sanitize-html
- Write <= 5-minute Lesson 13 guide on dynamic routes and XSS safety
- Verified worktree status and word count <= 750
```
