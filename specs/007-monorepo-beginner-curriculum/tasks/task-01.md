### Task 01: Lesson 01 — Monorepo Basics & Course Index

- [x] Completed

#### Full Description
Create the sibling lessons directory (`../my-personal-website-lessons/`), its master course `README.md`, and the first Git worktree (`lesson/01-monorepo-basics` branched from `main`) adding `lessons/README.md` and `lessons/01-monorepo-basics.md` so it can be opened as a Pull Request and merged cleanly into `main`.

#### Technical Instructions
1. Create `/home/ahmad/projects/my-personal-website-lessons/README.md` listing all 16 lessons.
2. Create worktree `../my-personal-website-lessons/lesson-01-monorepo-basics` on branch `lesson/01-monorepo-basics` branched from `main`.
3. Add `lessons/README.md` and `lessons/01-monorepo-basics.md` (≤ 750 words, plain English, 1-minute "Try It Yourself" check).
4. Commit only `lessons/` files on `lesson/01-monorepo-basics`.

#### Files Touched
- `../my-personal-website-lessons/README.md` (Created)
- `../my-personal-website-lessons/lesson-01-monorepo-basics/lessons/README.md` (Created)
- `../my-personal-website-lessons/lesson-01-monorepo-basics/lessons/01-monorepo-basics.md` (Created)

#### Verification Strategy
```bash
git worktree list && wc -w ../my-personal-website-lessons/lesson-01-monorepo-basics/lessons/01-monorepo-basics.md && git diff --stat main...lesson/01-monorepo-basics
```

#### Prepared Git Commit
```text
docs(lesson-01): add Lesson 01 (Monorepo Basics) and course index

- Branch lesson/01-monorepo-basics from main for clean PR merging
- Add beginner-friendly <= 5-minute Lesson 01 guide and lessons/README.md
- Verified worktree branch, clean PR diff vs main, and word count <= 750
```
