import { runHighlighterWithAstro } from "@astrojs/prism/dist/highlighter";
import { Marked, Renderer, type Tokens } from "marked";
import sanitizeHtml from "sanitize-html";
import { languages } from "virtual:blog-prism-languages";

export type RenderedPost = {
	html: string;
	warnings: { block: number; language: string | null }[];
};

const PLAIN_TAGS = new Set(["text", "plaintext", "plain", "txt"]);
const ALLOWED_TABLE_ALIGNS = new Set(["left", "center", "right"]);

function sanitizeTableCellAlign(
	tagName: string,
	attribs: sanitizeHtml.Attributes,
): sanitizeHtml.Tag {
	const align = attribs.align?.trim().toLowerCase();
	if (!align || !ALLOWED_TABLE_ALIGNS.has(align)) {
		const { align: _ignored, ...rest } = attribs;
		return { tagName, attribs: rest };
	}
	return { tagName, attribs: { ...attribs, align } };
}

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
	allowedTags: sanitizeHtml.defaults.allowedTags.concat([
		"img",
		"h1",
		"h2",
		"pre",
		"code",
		"span",
	]),
	allowedAttributes: {
		...sanitizeHtml.defaults.allowedAttributes,
		img: ["src", "alt", "title", "width", "height", "loading"],
		a: ["href", "name", "target", "rel"],
		th: ["align"],
		td: ["align"],
	},
	allowedClasses: {
		div: ["table-scroll", "mermaid-diagram"],
		span: [
			"token",
			"keyword",
			"atrule",
			"selector",
			"string",
			"char",
			"attr-value",
			"regex",
			"inserted",
			"number",
			"boolean",
			"constant",
			"property",
			"attr-name",
			"builtin",
			"symbol",
			"function",
			"class-name",
			"tag",
			"deleted",
			"comment",
			"prolog",
			"doctype",
			"cdata",
		],
	},
	transformTags: {
		th: sanitizeTableCellAlign,
		td: sanitizeTableCellAlign,
	},
};

function isHighlightableGrammar(tag: string): boolean {
	if (!tag) return false;
	if (tag === "astro") return true;
	if (!Object.hasOwn(languages, tag)) return false;
	const grammar = languages[tag];
	return typeof grammar === "object" && grammar !== null;
}

/**
 * Render post Markdown with Prism syntax highlighting for known fences
 * and per-render warnings for missing or unknown fence language tags.
 */
export function renderPostMarkdown(markdown: string): RenderedPost {
	let fenceCount = 0;
	const warnings: RenderedPost["warnings"] = [];

	const marked = new Marked({
		renderer: {
			code(token: Tokens.Code) {
				if (token.codeBlockStyle === "indented") {
					return Renderer.prototype.code.call(this, token);
				}

				const rawTag = token.lang?.trim().split(/\s+/, 1)[0] ?? "";
				const tag = rawTag.toLowerCase();

				// Intercept before fenceCount/Prism so Mermaid renders as a plain fallback and keeps warning indices stable
				if (tag === "mermaid") {
					const fallback = Renderer.prototype.code.call(this, {
						...token,
						lang: undefined,
						escaped: false,
					});
					return `<div class="mermaid-diagram">${fallback}</div>\n`;
				}

				fenceCount += 1;

				if (isHighlightableGrammar(tag)) {
					const { html } = runHighlighterWithAstro(tag, token.text);
					return `<pre><code>${html}</code></pre>\n`;
				}

				if (!PLAIN_TAGS.has(tag)) {
					warnings.push({ block: fenceCount, language: rawTag || null });
				}

				return Renderer.prototype.code.call(this, {
					...token,
					lang: undefined,
					escaped: false,
				});
			},
			table(token: Tokens.Table) {
				const html = Renderer.prototype.table.call(this, token);
				return `<div class="table-scroll">${html}</div>\n`;
			},
		},
	});

	const rawHtml = marked.parse(markdown, { async: false });
	return {
		html: sanitizeHtml(rawHtml, SANITIZE_OPTIONS),
		warnings,
	};
}
