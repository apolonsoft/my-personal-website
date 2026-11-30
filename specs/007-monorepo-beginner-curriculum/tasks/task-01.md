### Task 01: Lesson 01 — Monorepo Basics & Course Index

- [x] Completed

#### Full Description
Create the sibling lessons directory (`../my-personal-website-lessons/`), its master course `README.md`, and the first orphan Git worktree (`lesson/01-monorepo-basics`) teaching an absolute beginner what a monorepo, `package.json`, npm workspaces, and `.gitignore` are in ≤ 5 minutes.

#### Technical Instructions
1. Create `/home/ahmad/projects/my-personal-website-lessons/README.md` listing all 16 lessons and how to navigate between worktrees.
2. Create orphan worktree `../my-personal-website-lessons/lesson-01-monorepo-basics` on branch `lesson/01-monorepo-basics`.
3. Add starter monorepo skeleton files: `package.json`, `.gitignore`, `apps/api/.gitkeep`, `apps/web/.gitkeep`.
4. Write `LESSON.md` and `lessons/01-monorepo-basics.md` (≤ 750 words, plain English, 1-minute "Try It Yourself" check).
5. Commit all files on `lesson/01-monorepo-basics`.

#### Files Touched
- `../my-personal-website-lessons/README.md` (Created)
- `../my-personal-website-lessons/lesson-01-monorepo-basics/package.json` (Created)
- `../my-personal-website-lessons/lesson-01-monorepo-basics/.gitignore` (Created)
- `../my-personal-website-lessons/lesson-01-monorepo-basics/apps/api/.gitkeep` (Created)
- `../my-personal-website-lessons/lesson-01-monorepo-basics/apps/web/.gitkeep` (Created)
- `../my-personal-website-lessons/lesson-01-monorepo-basics/LESSON.md` (Created)
- `../my-personal-website-lessons/lesson-01-monorepo-basics/lessons/01-monorepo-basics.md` (Created)

#### Verification Strategy
```bash
git worktree list && wc -w ../my-personal-website-lessons/lesson-01-monorepo-basics/LESSON.md && git -C ../my-personal-website-lessons/lesson-01-monorepo-basics status
```

#### Prepared Git Commit
```text
docs(lesson-01): create monorepo basics lesson and orphan worktree

- Add beginner-friendly Lesson 01 guide (<= 5 min read) with Try It check
- Scaffold root package.json, .gitignore, and apps/api + apps/web placeholders
- Verified worktree branch, clean status, and word count <= 750
```
