### Task T003 — Bundle Prism’s language registry for the Worker

- [x] Completed

| Field | Value |
| --- | --- |
| Single target | Modify `apps/web/astro.config.mjs` |
| Depends on | T002 |
| Compatibility / issue | Backward compatible / unassigned |

## Rationale

Prism’s upstream Node loader resolves component filenames while handling a highlight. The deployed Worker needs those modules in its bundle and in Prism’s dependency order.

## Implementation

1. Use `createRequire(import.meta.url)` in the config to read `prismjs/components.json` and `prismjs/dependencies.js`. Collect `Object.keys(catalog.languages)` except `meta`. Obtain the order from `getLoader(catalog, ids, []).getIds()`.
2. Add one small Vite plugin beside the existing Tailwind plugin. Its `resolveId` handles exactly `virtual:blog-prism-languages` and returns a NUL-prefixed internal ID. Its `load` returns an ES module importing the Prism core first and one side-effect import of `prismjs/components/prism-<id>.min.js` per ordered ID.
3. Have the virtual module export `const languages = Prism.languages` from that same core instance. Form import paths only from installed package metadata. Preserve the existing React integration and Cloudflare adapter settings.

## Verification

- Run the Vite smoke check below from the worktree. It must find all nine acceptance languages, the mandatory aliases, and the PHP grammar dependency.
- `rtk proxy npm run check:web` must pass. T011 will exercise these imports in a built application route.

```sh
rtk proxy node --input-type=module <<'NODE'
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import config from './apps/web/astro.config.mjs';
const server = await createServer({ root: 'apps/web', configFile: false, plugins: config.vite.plugins, server: { middlewareMode: true, hmr: false }, appType: 'custom' });
try {
  const { languages } = await server.ssrLoadModule('virtual:blog-prism-languages');
  for (const tag of ['javascript', 'js', 'typescript', 'ts', 'python', 'java', 'rust', 'php', 'bash', 'json', 'css', 'markup-templating']) assert.ok(Object.hasOwn(languages, tag), tag);
} finally { await server.close(); }
NODE
```

## Suggested commit

```text
build(web): bundle Prism grammars for Cloudflare Workers

Use Prism’s component ordering to expose a server-side language registry in development and in the production bundle.
```
