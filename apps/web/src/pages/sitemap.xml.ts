import type { APIRoute } from "astro";
import { getPosts } from "../lib/posts";
import { toCanonicalUrl } from "../lib/seo";

export const prerender = false;

function escapeXml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

export const GET: APIRoute = async ({ locals, site }) => {
	const baseSite = site ?? new URL("https://www.apolonsoft.dev");
	const posts = await getPosts(locals, { limit: 100 });

	const latestPostDate =
		posts.length > 0
			? (posts[0].data.updatedDate ?? posts[0].data.pubDate).toISOString()
			: undefined;

	const entries: Array<{ loc: string; lastmod?: string }> = [
		{ loc: toCanonicalUrl("/", baseSite).toString(), lastmod: latestPostDate },
		{ loc: toCanonicalUrl("/blog/", baseSite).toString(), lastmod: latestPostDate },
		...posts.map((post) => ({
			loc: toCanonicalUrl(`/blog/${post.id}/`, baseSite).toString(),
			lastmod: (post.data.updatedDate ?? post.data.pubDate).toISOString(),
		})),
	];

	const urlsXml = entries
		.map(({ loc, lastmod }) => {
			const lastmodTag = lastmod ? `\n\t\t<lastmod>${escapeXml(lastmod)}</lastmod>` : "";
			return `\t<url>\n\t\t<loc>${escapeXml(loc)}</loc>${lastmodTag}\n\t</url>`;
		})
		.join("\n");

	const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`;

	return new Response(xml, {
		status: 200,
		headers: {
			"Content-Type": "application/xml; charset=utf-8",
		},
	});
};
