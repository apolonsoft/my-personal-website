// @ts-check
// @ts-expect-error -- node:module has no @types/node in web workspace
import { createRequire } from "node:module";
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

import cloudflare from "@astrojs/cloudflare";

const VIRTUAL_PRISM_LANGUAGES_ID = "virtual:blog-prism-languages";
const RESOLVED_VIRTUAL_PRISM_LANGUAGES_ID = `\0${VIRTUAL_PRISM_LANGUAGES_ID}`;

function blogPrismLanguagesPlugin() {
	return {
		name: "blog-prism-languages",
		/** @param {string} id */
		resolveId(id) {
			if (id === VIRTUAL_PRISM_LANGUAGES_ID) {
				return RESOLVED_VIRTUAL_PRISM_LANGUAGES_ID;
			}
		},
		/** @param {string} id */
		load(id) {
			if (id !== RESOLVED_VIRTUAL_PRISM_LANGUAGES_ID) return;
			const require = createRequire(import.meta.url);
			const catalog = require("prismjs/components.json");
			// @ts-expect-error -- prismjs/dependencies.js ships untyped CommonJS
			const getLoader = require("prismjs/dependencies.js");
			const ids = Object.keys(catalog.languages).filter((lang) => lang !== "meta");
			const orderedIds = getLoader(catalog, ids, []).getIds();
			const imports = orderedIds.map(
				(/** @type {string} */ lang) =>
					`import "prismjs/components/prism-${lang}.min.js";`,
			);
			return [
				'import Prism from "prismjs";',
				...imports,
				"export const languages = Prism.languages;",
			].join("\n");
		},
	};
}

// https://astro.build/config
export default defineConfig({
	site: "https://www.apolonsoft.dev",
	integrations: [react()],
	prefetch: {
		defaultStrategy: "hover",
	},
	build: {
		inlineStylesheets: "always",
	},
	vite: { plugins: [tailwindcss(), blogPrismLanguagesPlugin()] },
	adapter: cloudflare({
		platformProxy: {
			enabled: true,
		},
	}),
});
