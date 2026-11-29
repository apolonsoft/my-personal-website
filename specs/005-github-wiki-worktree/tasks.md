# Tasks: Codebase Wiki via Git Worktree

### Task 1: Configure `.gitignore`, `wiki` remote, and `.wiki/` git worktree
- [x] Completed

- **Full Description**: Add `/.wiki/` to `.gitignore`, register the GitHub Wiki repository as the `wiki` remote, and mount it in a `git worktree` at `.wiki/` on branch `wiki` (tracking `wiki/master` if initialized, or as an orphan branch if uninitialized).
- **Technical Instructions**:
  1. Append `/.wiki/` to `.gitignore`.
  2. Run `git remote add wiki https://github.com/apolonsoft/my-personal-website.wiki.git` (if not already present).
  3. Check `git ls-remote --heads wiki`. If `refs/heads/master` exists, run `git fetch wiki && git worktree add -b wiki .wiki wiki/master`; otherwise run `git worktree add --orphan -b wiki .wiki`.
- **Files Touched**:
  - Modified: `.gitignore`
  - Created (worktree): `.wiki/`
- **Verification Strategy**: `git worktree list && git status --short`
- **Prepared Git Commit**:
  ```text
  chore(repo): ignore .wiki git worktree directory

  - Add /.wiki/ to .gitignore so the GitHub Wiki worktree does not dirty main
  - Verified with git worktree list and git status
  ```

---

### Task 2: Generate and commit codebase Wiki pages in `.wiki/`
- [x] Completed

- **Full Description**: Inspect the codebase (`apps/api`, `apps/web`, `DESIGN.md`, `package.json`, `.github/workflows/deploy.yml`) and author 8 accurate GitHub Wiki pages in `.wiki/`, then commit them on the `wiki` branch.
- **Technical Instructions**:
  1. Read key source files in `apps/api/src/` and `apps/web/src/` to verify exact endpoints, models, bindings, and routes.
  2. Write `Home.md`, `_Sidebar.md`, `_Footer.md`, `Architecture.md`, `Backend-API.md`, `Frontend-and-Admin-UI.md`, `Local-Development.md`, and `Deployment-and-CI-CD.md` in `.wiki/`.
  3. Stage and commit all 8 files in `.wiki/` (`git -C .wiki add -A && git -C .wiki commit -m "docs: create initial codebase wiki"`).
- **Files Touched**:
  - Created in `.wiki/`: `Home.md`, `_Sidebar.md`, `_Footer.md`, `Architecture.md`, `Backend-API.md`, `Frontend-and-Admin-UI.md`, `Local-Development.md`, `Deployment-and-CI-CD.md`
- **Verification Strategy**: `git -C .wiki status && git -C .wiki log -1 --stat`
- **Prepared Git Commit**:
  ```text
  docs(wiki): create initial codebase wiki

  - Add Home, _Sidebar, _Footer, Architecture, Backend-API, Frontend-and-Admin-UI, Local-Development, and Deployment-and-CI-CD pages
  - Include Mermaid architecture and request-flow diagrams
  - Verified clean commit in .wiki worktree
  ```

---

### Task 3: Verify Wiki links, codebase accuracy, and provide push instructions
- [x] Completed

- **Full Description**: Verify that all internal Wiki links resolve to existing files in `.wiki/`, all referenced repository paths/scripts exist, `main` remains clean, and provide exact push instructions for GitHub Wiki.
- **Technical Instructions**:
  1. Verify every page linked in `_Sidebar.md` and `Home.md` exists as `<Page-Name>.md` in `.wiki/`.
  2. Verify `git worktree list` and `git status` on `main`.
  3. Present push instructions for both initialized and uninitialized GitHub Wiki states without pushing automatically.
- **Files Touched**:
  - None (verification only)
- **Verification Strategy**: `ls -1 .wiki/*.md && git worktree list`
- **Prepared Git Commit**:
  ```text
  docs(specs): mark github wiki worktree tasks complete

  - Verified all wiki links, file references, and git worktree isolation
  ```
