# Specification: Beginner Monorepo Curriculum (16 Progressive Lessons)

## Goal
Teach an absolute beginner (new to Python, Cloudflare, Astro/React, and CSS) how to build this personal website monorepo from scratch through 16 short, progressive lessons—each readable in ≤ 5 minutes and backed by its own Git worktree.

## User Stories
1. **As an absolute beginner**, I want every lesson to explain concepts in plain English with everyday analogies and zero unexplained jargon, so I can read and absorb each lesson in 5 minutes or less.
2. **As a hands-on learner**, I want each lesson to live in its own Git worktree branched from `main`, adding `lessons/XX-<slug>.md`, so I can open a Pull Request and merge each lesson cleanly into `main`.
3. **As a self-paced student**, I want a quick 1-minute "Try It Yourself" check at the end of every lesson so I can verify my understanding immediately.
4. **As the repository owner**, I want all lesson worktrees stored in a sibling folder (`../my-personal-website-lessons/`) so `my-personal-website` (`main`) stays completely clean.

## Answered Clarifications
1. **Worktree & PR workflow**: Every lesson worktree branches from `main` and adds `lessons/XX-<slug>.md` (explaining that step of the repo with runnable Try-It checks on the real code), so all 16 PRs can be opened and merged cleanly into `main` with zero conflicts.
2. **Worktree location**: Sibling folder outside the repo (`/home/ahmad/projects/my-personal-website-lessons/lesson-XX-<slug>/`).
3. **Curriculum scope**: Full monorepo journey (16 short lessons covering Monorepo basics, Python/FastAPI/D1/R2/Auth/Email, Astro/CSS/React/Service Bindings, SEO/Caching, and CI/CD).
4. **Language & teaching style**: English, with a quick 1-minute "Try It Yourself" check at the end of every lesson.

## Acceptance Criteria
- 16 Git branches (`lesson/01-...` through `lesson/16-...`) checked out as 16 Git worktrees under `/home/ahmad/projects/my-personal-website-lessons/`.
- Master course guide at `/home/ahmad/projects/my-personal-website-lessons/README.md`.
- Every lesson has `LESSON.md` (at the worktree root) and `lessons/XX-<slug>.md` (archived in the progressive chain).
- Every `LESSON.md` is ≤ 750 words (target 450–650 words ≈ 3–5 minutes read) and includes: What You'll Learn, The Big Idea, What We Built, 1-Minute "Try It Yourself" Check, and Next Up.
- Key backend and frontend milestone worktrees pass their respective verification commands (`pytest`, `astro build` / `tsc`).
- Application source code on `main` in `/home/ahmad/projects/my-personal-website` remains untouched.

## Non-Goals
- Modifying or refactoring production code on `main`.
- Creating live Cloudflare resources or deploying to production.
- Pushing lesson branches to GitHub.
