# Spec 005: Codebase Wiki via Git Worktree

## Overview
Generate a comprehensive, accurate documentation Wiki from the `my-personal-website` codebase and mount it in a `git worktree` at `.wiki/` wired to the GitHub Wiki remote (`https://github.com/apolonsoft/my-personal-website.wiki.git`).

## User Stories
- **As a maintainer**, I want a structured GitHub Wiki generated from the actual codebase (`apps/api`, `apps/web`, CI/CD, and local tooling) so contributors and future-me can understand the architecture, endpoints, and workflows quickly.
- **As a developer**, I want the Wiki mounted in a local `git worktree` (`.wiki/`) connected to the `wiki` remote so I can edit, preview, commit, and push Wiki updates without leaving the repository or polluting `main`.

## Answered Clarifications
1. **Worktree & Remote Strategy**: Add `.wiki.git` as a `wiki` remote and mount it via `git worktree` at `.wiki/`.
2. **GitHub Wiki Initialization Status**: Not yet initialized / unsure; handle both initialized (`wiki/master` exists) and uninitialized (`--orphan wiki`) states cleanly.
3. **Wiki Content Scope**: Full codebase wiki (`Home.md`, `_Sidebar.md`, `_Footer.md`, `Architecture.md`, `Backend-API.md`, `Frontend-and-Admin-UI.md`, `Local-Development.md`, `Deployment-and-CI-CD.md`) with Mermaid diagrams.
4. **Deployment Behavior**: Commit locally in `.wiki/` and pause for user review before pushing to GitHub Wiki.

## Acceptance Criteria
- [ ] `/.wiki/` is ignored in `.gitignore` so `main` stays clean.
- [ ] `wiki` git remote points to `https://github.com/apolonsoft/my-personal-website.wiki.git`.
- [ ] `.wiki/` is a valid `git worktree` on branch `wiki`.
- [ ] All 8 Wiki markdown pages are generated from verified codebase files and committed in `.wiki/`.
- [ ] All internal Wiki links resolve to existing pages in `.wiki/`, and all referenced file paths/endpoints/scripts exist in the repository.
- [ ] Changes are NOT pushed to GitHub Wiki automatically.

## Non-Goals
- Modifying application source code in `apps/api` or `apps/web`.
- Adding a GitHub Actions workflow to auto-sync the Wiki.
- Pushing to `apolonsoft/my-personal-website.wiki.git` without user review.
