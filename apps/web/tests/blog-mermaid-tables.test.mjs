import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { createTestHarness } from "wrangler";
import { mermaidAndTablesMarkdown } from "./fixtures/blog-api.mjs";

const ADMIN_COOKIE = "apolonsoft_session=fixture-admin";

let server;
let wrapperDir;

function previewRequest(body, cookie = ADMIN_COOKIE) {
	return server.fetch("/api/cms/preview", {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Cookie: cookie,
		},
		body: JSON.stringify(body),
	});
}

describe("blog Mermaid diagrams and GFM tables Worker routes", () => {
	before(async () => {
		const fixturePath = fileURLToPath(
			new URL("./fixtures/blog-api.mjs", import.meta.url),
		);
		// workerd rejects non-handler named exports on a Worker entrypoint
		wrapperDir = mkdtempSync(join(tmpdir(), "blog-mermaid-fixture-"));
		const wrapperMain = join(wrapperDir, "worker.mjs");
		writeFileSync(wrapperMain, `export { default } from ${JSON.stringify(fixturePath)};\n`);

		server = createTestHarness({
			workers: [
				{
					configPath: fileURLToPath(new URL("../wrangler.json", import.meta.url)),
					bindingOverrides: { API: "blog-api-fixture" },
				},
				{
					config: {
						name: "blog-api-fixture",
						main: wrapperMain,
						compatibility_date: "2025-10-08",
					},
				},
			],
		});
		await server.listen();
	});

	after(async () => {
		if (server) {
			await server.close();
		}
		if (wrapperDir) {
			rmSync(wrapperDir, { recursive: true, force: true });
		}
	});

	it("renders Mermaid placeholders with public/preview parity and escaped entities", async () => {
		const [publicRes, previewRes] = await Promise.all([
			server.fetch("/blog/mermaid-and-tables/"),
			previewRequest({ content: mermaidAndTablesMarkdown }),
		]);

		assert.equal(publicRes.status, 200);
		assert.equal(previewRes.status, 200);

		const publicHtml = await publicRes.text();
		const preview = await previewRes.json();

		assert.ok(
			publicHtml.includes(preview.html),
			"published HTML should include rendered preview HTML verbatim",
		);

		const mermaidBlocks = [
			...preview.html.matchAll(
				/<div class="mermaid-diagram"><pre><code>([\s\S]*?)<\/code><\/pre>\s*<\/div>/g,
			),
		];
		assert.equal(mermaidBlocks.length, 2, "expected mermaid and MERMAID title=extra blocks");

		for (const [, blockHtml] of mermaidBlocks) {
			assert.doesNotMatch(blockHtml, /<span class="token/);
		}

		assert.match(mermaidBlocks[0][1], /flowchart LR/);
		assert.match(mermaidBlocks[0][1], /CI Pipeline \(--json \/ suite run\)/);
		assert.match(mermaidBlocks[0][1], /iOS Simulator &amp; iPhone/);
		assert.match(mermaidBlocks[0][1], /--&gt;/);

		assert.match(mermaidBlocks[1][1], /sequenceDiagram/);
		assert.match(mermaidBlocks[1][1], /&lt;hello&gt; &amp; bye/);
	});

	it("excludes Mermaid fences from Prism warnings and leaves indented code plain", async () => {
		const previewRes = await previewRequest({ content: mermaidAndTablesMarkdown });
		assert.equal(previewRes.status, 200);
		const preview = await previewRes.json();

		assert.deepEqual(
			preview.warnings,
			[{ block: 1, language: null }],
			"Mermaid blocks must not increment fenceCount or emit warnings",
		);

		assert.match(preview.html, /<pre><code>flowchart TD\n  X --&gt; Y\n<\/code><\/pre>/);
		assert.equal((preview.html.match(/class="mermaid-diagram"/g) ?? []).length, 2);
		assert.match(preview.html, /<span class="token keyword">const<\/span>/);
	});

	it("mounts MermaidRenderer script only on posts containing Mermaid diagrams", async () => {
		const [highlightRes, mixedRes, mermaidRes] = await Promise.all([
			server.fetch("/blog/highlight-sample/"),
			server.fetch("/blog/mixed-fences/"),
			server.fetch("/blog/mermaid-and-tables/"),
		]);

		for (const res of [highlightRes, mixedRes, mermaidRes]) {
			assert.equal(res.status, 200);
		}

		const [highlightHtml, mixedHtml, mermaidHtml] = await Promise.all([
			highlightRes.text(),
			mixedRes.text(),
			mermaidRes.text(),
		]);

		// Strip inlined <style> blocks since global.css defines .mermaid-diagram for all pages
		const stripStyles = (html) => html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");

		assert.doesNotMatch(stripStyles(highlightHtml), /MermaidRenderer|mermaid/i);
		assert.doesNotMatch(stripStyles(mixedHtml), /MermaidRenderer|mermaid/i);
		assert.match(mermaidHtml, /<script\b[^>]*src="[^"]*MermaidRenderer[^"]*\.js"[^>]*>/);
	});

	it("wraps GFM tables in .table-scroll, preserves valid align and inline markup, and strips unsafe HTML", async () => {
		const previewRes = await previewRequest({ content: mermaidAndTablesMarkdown });
		assert.equal(previewRes.status, 200);
		const { html } = await previewRes.json();

		assert.match(html, /<div class="table-scroll"><table>/);
		assert.match(html, /<th align="left">Capability<\/th>/);
		assert.match(html, /<th align="center">Target<\/th>/);
		assert.match(html, /<th align="right">Notes<\/th>/);

		assert.match(html, /<td align="left"><strong>Mobile<\/strong><\/td>/);
		assert.match(html, /<td align="center"><code>iOS &amp; Android<\/code><\/td>/);
		assert.match(html, /<td align="right"><em>Fast<\/em> <a href="https:\/\/example\.com">docs<\/a><\/td>/);

		assert.match(html, /<th>Bad<\/th>/);
		assert.match(html, /<td align="right">Ok<\/td>/);
		assert.doesNotMatch(html, /align="justify"|<th align[ >]|style=|onclick=|<script>/);
	});
});
