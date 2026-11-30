### Task 10: Lesson 10 — Your First Astro Page & Layouts

- [ ] Pending

#### Full Description
Branch from `lesson/09-auth-jwt-and-email` into `lesson/10-astro-pages-and-layouts` and teach HTML basics, how Astro builds fast web pages, and reusable layouts/components (`Page.astro`, `BaseHead.astro`, `Header.astro`, `Footer.astro`, `index.astro`).

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-10-astro-pages-and-layouts` from `lesson/09-auth-jwt-and-email`.
2. Scaffold `apps/web/package.json`, `astro.config.mjs`, `tsconfig.json`, `src/layouts/Page.astro`, `src/components/BaseHead.astro`, `Header.astro`, `Footer.astro`, and `src/pages/index.astro`.
3. Write `LESSON.md` and `lessons/10-astro-pages-and-layouts.md` (≤ 750 words), verify `npm run build` in `apps/web`, and commit.

#### Files Touched
- `../my-personal-website-lessons/lesson-10-astro-pages-and-layouts/apps/web/package.json` (Created)
- `../my-personal-website-lessons/lesson-10-astro-pages-and-layouts/apps/web/astro.config.mjs` (Created)
- `../my-personal-website-lessons/lesson-10-astro-pages-and-layouts/apps/web/tsconfig.json` (Created)
- `../my-personal-website-lessons/lesson-10-astro-pages-and-layouts/apps/web/src/layouts/Page.astro` (Created)
- `../my-personal-website-lessons/lesson-10-astro-pages-and-layouts/apps/web/src/components/BaseHead.astro` (Created)
- `../my-personal-website-lessons/lesson-10-astro-pages-and-layouts/apps/web/src/components/Header.astro` (Created)
- `../my-personal-website-lessons/lesson-10-astro-pages-and-layouts/apps/web/src/components/Footer.astro` (Created)
- `../my-personal-website-lessons/lesson-10-astro-pages-and-layouts/apps/web/src/pages/index.astro` (Created)
- `../my-personal-website-lessons/lesson-10-astro-pages-and-layouts/LESSON.md` (Modified)
- `../my-personal-website-lessons/lesson-10-astro-pages-and-layouts/lessons/10-astro-pages-and-layouts.md` (Created)

#### Verification Strategy
```bash
wc -w ../my-personal-website-lessons/lesson-10-astro-pages-and-layouts/LESSON.md && git -C ../my-personal-website-lessons/lesson-10-astro-pages-and-layouts status
```

#### Prepared Git Commit
```text
docs(lesson-10): add Astro pages and layouts lesson worktree

- Scaffold apps/web with Astro 5, Page layout, Header, Footer, and homepage
- Write <= 5-minute Lesson 10 guide introducing HTML and Astro
- Verified Astro build and word count <= 750
```
