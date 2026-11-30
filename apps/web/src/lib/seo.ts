import { SITE_DESCRIPTION, SITE_TITLE, profile } from "../constants";
import type { BlogPostData } from "./posts";

export const DEFAULT_OG_IMAGE = "/og-default.png";
export const DEFAULT_OG_IMAGE_ALT = SITE_TITLE;

export function toCanonicalUrl(pathname: string, site: URL): URL {
	const normalized =
		pathname === "/" ||
		pathname.endsWith("/") ||
		pathname.split("/").pop()?.includes(".")
			? pathname
			: `${pathname}/`;
	return new URL(normalized, site);
}

export function serializeJsonLd(data: unknown): string {
	return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function buildHomeJsonLd(site: URL): Record<string, unknown> {
	const homeUrl = toCanonicalUrl("/", site).toString();
	return {
		"@context": "https://schema.org",
		"@graph": [
			{
				"@type": "Organization",
				"@id": `${homeUrl}#organization`,
				name: profile.name,
				url: homeUrl,
				description: SITE_DESCRIPTION,
				logo: {
					"@type": "ImageObject",
					url: new URL("/favicon.svg", site).toString(),
				},
			},
			{
				"@type": "WebSite",
				"@id": `${homeUrl}#website`,
				name: SITE_TITLE,
				url: homeUrl,
				description: SITE_DESCRIPTION,
				publisher: {
					"@id": `${homeUrl}#organization`,
				},
			},
		],
	};
}

export function buildBlogIndexJsonLd(
	site: URL,
	description: string,
): Record<string, unknown> {
	const homeUrl = toCanonicalUrl("/", site).toString();
	const blogUrl = toCanonicalUrl("/blog/", site).toString();
	return {
		"@context": "https://schema.org",
		"@graph": [
			{
				"@type": "Blog",
				"@id": `${blogUrl}#blog`,
				name: `Blog — ${profile.name}`,
				url: blogUrl,
				description,
				publisher: {
					"@type": "Organization",
					name: profile.name,
					url: homeUrl,
				},
			},
			{
				"@type": "BreadcrumbList",
				itemListElement: [
					{
						"@type": "ListItem",
						position: 1,
						name: "Home",
						item: homeUrl,
					},
					{
						"@type": "ListItem",
						position: 2,
						name: "Blog",
						item: blogUrl,
					},
				],
			},
		],
	};
}

export function buildBlogPostingJsonLd(
	site: URL,
	slug: string,
	post: BlogPostData,
): Record<string, unknown> {
	const homeUrl = toCanonicalUrl("/", site).toString();
	const blogUrl = toCanonicalUrl("/blog/", site).toString();
	const postUrl = toCanonicalUrl(`/blog/${slug}/`, site).toString();
	const imageUrl = new URL(post.heroImage || DEFAULT_OG_IMAGE, site).toString();

	return {
		"@context": "https://schema.org",
		"@graph": [
			{
				"@type": "BlogPosting",
				"@id": `${postUrl}#article`,
				headline: post.title,
				description: post.description,
				image: imageUrl,
				datePublished: post.pubDate.toISOString(),
				dateModified: (post.updatedDate ?? post.pubDate).toISOString(),
				articleSection: post.category,
				author: {
					"@type": "Organization",
					name: profile.name,
					url: homeUrl,
				},
				publisher: {
					"@type": "Organization",
					name: profile.name,
					url: homeUrl,
					logo: {
						"@type": "ImageObject",
						url: new URL("/favicon.svg", site).toString(),
					},
				},
				mainEntityOfPage: {
					"@type": "WebPage",
					"@id": postUrl,
				},
			},
			{
				"@type": "BreadcrumbList",
				itemListElement: [
					{
						"@type": "ListItem",
						position: 1,
						name: "Home",
						item: homeUrl,
					},
					{
						"@type": "ListItem",
						position: 2,
						name: "Blog",
						item: blogUrl,
					},
					{
						"@type": "ListItem",
						position: 3,
						name: post.title,
						item: postUrl,
					},
				],
			},
		],
	};
}
