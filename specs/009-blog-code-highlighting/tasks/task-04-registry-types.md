### Task T004 — Type the server-side language registry

- [x] Completed

| Field | Value |
| --- | --- |
| Single target | Modify `apps/web/src/env.d.ts` |
| Depends on | T003 |
| Compatibility / issue | Backward compatible / unassigned |

## Rationale

The shared TypeScript renderer needs a type for the Vite module. The existing script-style ambient declaration file already owns web environment types.

## Implementation

1. Add an ambient `declare module "virtual:blog-prism-languages"` declaration exporting `const languages: Readonly<Record<string, unknown>>`.
2. Keep the ambient file in script scope. The existing `Env`, `Runtime`, and global `App.Locals` declarations must remain available when TypeScript checks pages and endpoints.

## Verification

- `rtk proxy npm exec --workspace=apps/web -- tsc --noEmit` must exit successfully.
- Compare the literal module ID and export name with T003. T005 will consume this declaration and narrow registry values before use.

## Suggested commit

```text
build(web): type the bundled Prism language registry

Expose the virtual module’s read-only registry to the web workspace’s TypeScript compiler.
```
