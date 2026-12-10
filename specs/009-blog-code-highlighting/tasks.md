# Blog code highlighting tasks

Execute one task at a time on `feat/blog-code-highlighting`. Paths are relative to the worktree root. Each task brief owns one implementation or test file and includes its rationale, steps, checks and proposed commit. Update the matching checkbox here and in its brief after verification. [Implementation plan](./plan.md) · [Local acceptance checks](./tasks/index.md)

## Ordered checklist

- [x] T001 Modify `apps/web/package.json`. [Declare the Astro Prism dependencies](./tasks/task-01-web-dependencies.md)
- [x] T002 Modify `package-lock.json`. [Synchronize the workspace lockfile](./tasks/task-02-workspace-lock.md)
- [x] T003 Modify `apps/web/astro.config.mjs`. [Bundle Prism’s language registry for the Worker](./tasks/task-03-worker-grammars.md)
- [x] T004 Modify `apps/web/src/env.d.ts`. [Type the server-side language registry](./tasks/task-04-registry-types.md)
- [x] T005 Create `apps/web/src/lib/render-post-markdown.ts`. [Render and sanitize fenced Markdown](./tasks/task-05-shared-renderer.md)
- [x] T006 Modify `apps/web/src/pages/blog/[...slug].astro`. [Serve highlighted HTML on published posts](./tasks/task-06-published-posts.md)
- [ ] T007 Modify `apps/web/src/styles/global.css`. [Style code tokens in both article containers](./tasks/task-07-article-token-colors.md)
- [ ] T008 Create `apps/web/src/pages/api/cms/preview.ts`. [Expose a private authenticated preview endpoint](./tasks/task-08-cms-preview-endpoint.md)
- [ ] T009 Modify `apps/web/src/components/admin/PostEditorModal.tsx`. [Show the current server preview in the editor](./tasks/task-09-editor-preview.md)
- [ ] T010 Create `apps/web/tests/fixtures/blog-api.mjs`. [Supply a deterministic local CMS fixture](./tasks/task-10-cms-test-fixture.md)
- [ ] T011 Create `apps/web/tests/blog-highlighting.test.mjs`. [Exercise published posts and previews in the built Worker](./tasks/task-11-worker-acceptance-tests.md)
