### Task T002 — Synchronize the workspace lockfile

- [x] Completed

| Field | Value |
| --- | --- |
| Single target | Modify `package-lock.json` |
| Depends on | T001 |
| Compatibility / issue | Backward compatible / unassigned |

## Rationale

CI installs from the root npm lockfile. Its web workspace entry needs to match the manifest so a fresh checkout gets the same package resolution.

## Implementation

1. From the worktree root, run `rtk proxy npm install --package-lock-only --ignore-scripts --no-audit --no-fund`.
2. Inspect the `packages["apps/web"].dependencies` diff. Reuse the existing package entries and integrity hashes. Resolve unrelated lockfile churn before recording the change.

## Verification

- `rtk proxy npm ci --prefer-offline --no-audit --no-fund` must succeed.
- `rtk proxy npm ls @astrojs/prism prismjs --workspace=apps/web` must resolve the two pinned versions to a shared Prism installation.

## Suggested commit

```text
build(web): lock syntax highlighting dependencies

Record the web workspace declarations and verify a clean npm install resolves the existing Prism package versions.
```
