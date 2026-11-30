### Task 11: Lesson 11 — Styling with CSS & Tailwind CSS v4

- [ ] Pending

#### Full Description
Branch from `lesson/10-astro-pages-and-layouts` into `lesson/11-css-and-tailwind` and teach CSS fundamentals (selectors, box model, Flexbox/Grid, CSS custom properties) and Tailwind CSS v4 utility classes.

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-11-css-and-tailwind` from `lesson/10-astro-pages-and-layouts`.
2. Add `@tailwindcss/vite` plugin, `apps/web/src/styles/global.css`, `apps/web/src/pages/about.astro`, and `apps/web/src/components/Skills.astro`.
3. Write `LESSON.md` and `lessons/11-css-and-tailwind.md` (≤ 750 words), verify build, and commit.

#### Files Touched
- `../my-personal-website-lessons/lesson-11-css-and-tailwind/apps/web/astro.config.mjs` (Modified)
- `../my-personal-website-lessons/lesson-11-css-and-tailwind/apps/web/src/styles/global.css` (Created)
- `../my-personal-website-lessons/lesson-11-css-and-tailwind/apps/web/src/pages/about.astro` (Created)
- `../my-personal-website-lessons/lesson-11-css-and-tailwind/apps/web/src/components/Skills.astro` (Created)
- `../my-personal-website-lessons/lesson-11-css-and-tailwind/LESSON.md` (Modified)
- `../my-personal-website-lessons/lesson-11-css-and-tailwind/lessons/11-css-and-tailwind.md` (Created)

#### Verification Strategy
```bash
wc -w ../my-personal-website-lessons/lesson-11-css-and-tailwind/LESSON.md && git -C ../my-personal-website-lessons/lesson-11-css-and-tailwind status
```

#### Prepared Git Commit
```text
docs(lesson-11): add CSS and Tailwind CSS v4 lesson worktree

- Add global.css, Tailwind v4 Vite plugin, about page, and Skills component
- Write <= 5-minute Lesson 11 guide teaching CSS basics and Tailwind utilities
- Verified build and word count <= 750
```
