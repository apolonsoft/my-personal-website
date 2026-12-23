# Task Index — Blog Mermaid Diagrams & GFM Tables

Source of truth: [spec.md](../spec.md) · Architecture: [plan.md](../plan.md)

Branch: `feat/blog-mermaid-tables` · Worktree: `/home/ahmad/projects/my-personal-website-blog-mermaid-tables`

| ID | Task | Status | Files |
| --- | --- | --- | --- |
| Task 01 | [Add `mermaid` dependency to `apps/web`](./task-01-mermaid-dependency.md) | Completed | `apps/web/package.json`, `package-lock.json` |
| Task 02 | [Intercept Mermaid fences & wrap/sanitize GFM tables](./task-02-markdown-mermaid-and-tables.md) | Completed | `apps/web/src/lib/render-post-markdown.ts` |
| Task 03 | [Add editorial table & diagram CSS](./task-03-article-table-and-diagram-css.md) | Completed | `apps/web/src/styles/global.css` |
| Task 04 | [Create shared lazy-loaded Mermaid client module](./task-04-mermaid-client-renderer.md) | Completed | `apps/web/src/lib/mermaid-client.ts` |
| Task 05 | [Mount conditional Mermaid loader on published posts](./task-05-public-post-mermaid-loader.md) | Completed | `apps/web/src/components/MermaidRenderer.astro`, `apps/web/src/pages/blog/[...slug].astro` |
| Task 06 | [Wire Mermaid rendering & warnings into Preview](./task-06-admin-preview-mermaid.md) | Completed | `apps/web/src/components/admin/PostEditorModal.tsx` |
| Task 07 | [Add Worker fixture & tests for Mermaid and tables](./task-07-worker-tests-mermaid-and-tables.md) | Completed | `apps/web/tests/fixtures/blog-api.mjs`, `apps/web/tests/blog-mermaid-tables.test.mjs` |
| Task 08 | [Browser E2E & responsive verification](./task-08-browser-e2e-verification.md) | Pending | Verification only (no code edits) |

## Execution Rule

Execute one task at a time in order (`Task 01` → `Task 08`). After each task:
1. Run its verification command inside `/home/ahmad/projects/my-personal-website-blog-mermaid-tables`.
2. Update the task file checkbox (`- [x] Completed`) and status in this table (`Completed`).
3. Present per-file change log, verification output, and prepared Git commit command, then pause for approval before starting the next task.
