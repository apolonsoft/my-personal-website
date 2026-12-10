# Task index and local acceptance checks

The feature’s ordered checklist records the current status of every task. [SpecKit task status](../tasks.md#ordered-checklist)

| Work | Task briefs in execution order |
| --- | --- |
| Establish the Worker language registry | [T001 Declare the Astro Prism dependencies](task-01-web-dependencies.md) · [T002 Synchronize the workspace lockfile](task-02-workspace-lock.md) · [T003 Bundle Prism’s language registry for the Worker](task-03-worker-grammars.md) · [T004 Type the server-side language registry](task-04-registry-types.md) |
| Render published code | [T005 Render and sanitize fenced Markdown](task-05-shared-renderer.md) · [T006 Serve highlighted HTML on published posts](task-06-published-posts.md) · [T007 Style code tokens in both article containers](task-07-article-token-colors.md) |
| Preview unsaved code | [T008 Expose a private authenticated preview endpoint](task-08-cms-preview-endpoint.md) · [T009 Show the current server preview in the editor](task-09-editor-preview.md) |
| Verify the production routes | [T010 Supply a deterministic local CMS fixture](task-10-cms-test-fixture.md) · [T011 Exercise published posts and previews in the built Worker](task-11-worker-acceptance-tests.md) |

## Browser checks in the feature worktree

1. From the worktree root, initialize local D1 with `rtk proxy npm run db:migrate:local`. In one terminal start `rtk proxy npm run dev:api`. In another run `rtk proxy npm run preview --workspace=apps/web -- --local --port 8788`. These exercise the built Astro Worker and local CMS.
2. Sign in at `http://127.0.0.1:8788/admin` using the local admin, or use the site's onboarding if the local database is fresh. Create a local test post using the nine samples in AC-001. Include `const message = "one"` and a line wider than the phone viewport.
3. Open Preview, then publish the same Markdown. Inspect one keyword and one string in DevTools. Each token’s computed color must match across views and the two token types must be visually distinct. Disable browser JavaScript on the public article and reload. At 375 px wide, the long block should scroll independently of the page.
4. Exercise AC-002 and AC-003 in a local post. Preview and publish the mixed fences, confirm which two warnings the author sees, and correct the tags in a later unsaved edit. Check the published page before and after saving.
5. Exercise rapid tab changes with throttled requests, then simulate a failed preview in the browser. Reopen Preview after reconnecting and confirm the current draft is still present. Test a session expiry in a separate tab by signing out there before reopening Preview in the original editor.

The HTTP regression suite uses an isolated Wrangler service binding and fixed sample posts. It can run independently of this browser setup. [Worker test instructions](./task-11-worker-acceptance-tests.md)
