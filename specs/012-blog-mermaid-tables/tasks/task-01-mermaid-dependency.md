### Task 01: Add `mermaid` dependency to `apps/web`

- [x] Completed

**Description**
Install the official `mermaid` v11 package in the `@my-personal-website/web` workspace and update the root `package-lock.json`. No application code is modified in this task.

**Rationale**
Required to support all Mermaid diagram types with `securityLevel: "strict"` and `suppressErrorRendering: true` (`spec.md` US-1, US-5, FR-2, FR-3). Installing in `apps/web` keeps the dependency scoped to the frontend workspace where it is dynamically imported on the client.

**Technical Instructions**
1. From `/home/ahmad/projects/my-personal-website-blog-mermaid-tables`, install `mermaid` v11 in `apps/web`:
   ```bash
   npm install mermaid@^11 --workspace=apps/web
   ```
2. Verify `apps/web/package.json` lists `"mermaid": "^11..."` under `dependencies` and `package-lock.json` is updated cleanly with no unrelated workspace drift.
3. Run `npm run check:web` to confirm Astro build, TypeScript check, and Wrangler dry run still pass with zero errors.

**Files Touched**
- Modified: `apps/web/package.json` — declare `mermaid` (`^11`) runtime dependency in the web workspace.
- Modified: `package-lock.json` — synchronize npm workspace lockfile for `mermaid` and its transitive dependencies.

**Verification Strategy**
```bash
cd /home/ahmad/projects/my-personal-website-blog-mermaid-tables && npm run check:web
```
Expected: `astro build`, `tsc`, and `wrangler deploy --dry-run` all succeed with exit code `0`.

**Prepared Git Commit**
```text
chore(web): add mermaid v11 dependency for blog diagrams

- Add mermaid (^11) to apps/web/package.json dependencies
- Sync root package-lock.json for the web workspace
- Verified: npm run check:web
```
