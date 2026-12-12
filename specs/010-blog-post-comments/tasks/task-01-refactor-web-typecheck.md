### Task 01: Refactor — restore clean `npm run check:web` baseline

- [x] Completed

**Description**
`main` currently has two pre-existing TypeScript errors that cause `npm run check:web` (`astro build && tsc && wrangler deploy --dry-run`) to exit non-zero: an unused `// @ts-expect-error` directive in `apps/web/astro.config.mjs` and a missing `formatCountLabel` import in `apps/web/src/components/admin/PostEditorModal.tsx`. Fix both with zero functional changes so every subsequent web task has a clean `npm run check:web` verification gate.

**Rationale**
Preparatory refactoring required by `single-file-tasks.md`: clears pre-existing typecheck noise in a file the feature modifies (`PostEditorModal.tsx`) without mixing unrelated fixes into feature tasks.

**Technical Instructions**
1. In `apps/web/astro.config.mjs`:
   - Remove line 2: `// @ts-expect-error -- node:module has no @types/node in web workspace` (leaving `// @ts-check` on line 1 and `import { createRequire } from "node:module";` right below it).
2. In `apps/web/src/components/admin/PostEditorModal.tsx`:
   - Import `formatCountLabel` from `../../lib/engagement` at the top of the file:
     ```ts
     import { formatCountLabel } from "../../lib/engagement";
     ```
3. Verify zero runtime behavior changes by running `npm run check:web` and `apps/web/tests/blog-highlighting.test.mjs`.

**Files Touched**
- Modified: `apps/web/astro.config.mjs`
- Modified: `apps/web/src/components/admin/PostEditorModal.tsx`

**Verification Strategy**
```bash
npm run check:web && node --test apps/web/tests/blog-highlighting.test.mjs
```
Expect `0` TypeScript errors, successful `astro build` and `wrangler deploy --dry-run`, and `6` passing tests in `blog-highlighting.test.mjs`.

**Prepared Git Commit**
```text
fix(web): restore clean TypeScript check in astro config and post editor

- Remove unused @ts-expect-error directive in apps/web/astro.config.mjs
- Import missing formatCountLabel helper in PostEditorModal.tsx
- Zero functional change; restores clean npm run check:web baseline
- Verified: npm run check:web && node --test apps/web/tests/blog-highlighting.test.mjs
```
