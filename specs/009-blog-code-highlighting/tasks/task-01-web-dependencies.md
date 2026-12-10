### Task T001 — Declare the Astro Prism dependencies

- [x] Completed

| Field | Value |
| --- | --- |
| Single target | Modify `apps/web/package.json` |
| Depends on | None |
| Compatibility / issue | Backward compatible / unassigned |

## Rationale

The web workspace will import the official highlighter and read its grammar catalog at build time. Both packages are currently present only through Astro’s dependency tree.

## Implementation

1. Add exact runtime dependencies `@astrojs/prism` at `3.3.0` and `prismjs` at `1.30.0` in the existing dependency order. These match the installed versions.
2. Keep the existing `marked` and `sanitize-html` dependencies. The server renderer will still use both.

## Verification

- `rtk proxy npm pkg get dependencies.@astrojs/prism dependencies.prismjs --workspace=apps/web` must report `3.3.0` and `1.30.0`.
- `rtk proxy git diff -- apps/web/package.json` must show the two declarations. T002 handles npm’s generated lockfile.

## Suggested commit

```text
build(web): declare Astro Prism and its grammar catalog

Make the highlighter and its build-time language data direct web workspace dependencies at the existing locked versions.
```
