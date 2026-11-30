### Task 16: Lesson 16 — Automated Testing & CI/CD with GitHub Actions

- [ ] Pending

#### Full Description
Branch from `lesson/15-seo-caching-and-rss` into `lesson/16-cicd-and-deploy` and teach CI/CD, GitHub Actions workflows (running `pytest`, `astro build`, `tsc`, `wrangler deploy --dry-run`), auto-migrating D1, and deploying both Cloudflare Workers on push to `main`.

#### Technical Instructions
1. Create worktree `../my-personal-website-lessons/lesson-16-cicd-and-deploy` from `lesson/15-seo-caching-and-rss`.
2. Add `.github/workflows/deploy.yml` and final `README.md`.
3. Write `LESSON.md` and `lessons/16-cicd-and-deploy.md` (≤ 750 words) with a final course graduation checklist, verify, and commit.

#### Files Touched
- `../my-personal-website-lessons/lesson-16-cicd-and-deploy/.github/workflows/deploy.yml` (Created)
- `../my-personal-website-lessons/lesson-16-cicd-and-deploy/README.md` (Created)
- `../my-personal-website-lessons/lesson-16-cicd-and-deploy/LESSON.md` (Modified)
- `../my-personal-website-lessons/lesson-16-cicd-and-deploy/lessons/16-cicd-and-deploy.md` (Created)

#### Verification Strategy
```bash
git worktree list && wc -w ../my-personal-website-lessons/lesson-16-cicd-and-deploy/LESSON.md && git -C ../my-personal-website-lessons/lesson-16-cicd-and-deploy status
```

#### Prepared Git Commit
```text
docs(lesson-16): add GitHub Actions CI/CD and deploy lesson worktree

- Add .github/workflows/deploy.yml and final monorepo README.md
- Write <= 5-minute Lesson 16 guide on CI/CD and Cloudflare deployment
- Verified all 16 worktrees, clean status, and word count <= 750
```
