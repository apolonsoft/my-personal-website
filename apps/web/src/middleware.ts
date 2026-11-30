import { defineMiddleware } from "astro:middleware";
import {
	PRIVATE_NO_STORE_CACHE_CONTROL,
	PUBLIC_SWR_CACHE_CONTROL,
	isCacheablePublicPath,
	matchEdgeCache,
	putEdgeCache,
} from "./lib/cache";

const PRIVATE_NO_STORE_PREFIXES = [
	"/admin",
	"/login",
	"/onboarding",
	"/forgot-password",
	"/reset-password",
];

function isPrivateNoStorePath(pathname: string): boolean {
	return PRIVATE_NO_STORE_PREFIXES.some(
		(prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
	);
}

function needsBlogTrailingSlash(pathname: string): boolean {
	if (pathname === "/blog") {
		return true;
	}
	if (!pathname.startsWith("/blog/") || pathname.endsWith("/")) {
		return false;
	}
	const lastSegment = pathname.split("/").pop() ?? "";
	return !lastSegment.includes(".");
}

function withHeaders(
	response: Response,
	mutate: (headers: Headers) => void,
): Response {
	const headers = new Headers(response.headers);
	mutate(headers);
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
}

export const onRequest = defineMiddleware(async (context, next) => {
	const { request, url, locals } = context;
	const { pathname, search } = url;

	if (
		(request.method === "GET" || request.method === "HEAD") &&
		needsBlogTrailingSlash(pathname)
	) {
		return context.redirect(`${pathname}/${search}`, 301);
	}

	if (isPrivateNoStorePath(pathname)) {
		const response = await next();
		return withHeaders(response, (headers) => {
			headers.set("Cache-Control", PRIVATE_NO_STORE_CACHE_CONTROL);
		});
	}

	if (request.method === "GET" && isCacheablePublicPath(pathname)) {
		const cached = await matchEdgeCache(url);
		if (cached) {
			return withHeaders(cached, (headers) => {
				headers.set("X-Edge-Cache", "HIT");
			});
		}

		const response = await next();
		if (response.status === 200) {
			const cacheable = withHeaders(response, (headers) => {
				headers.set("Cache-Control", PUBLIC_SWR_CACHE_CONTROL);
				headers.set("X-Edge-Cache", "MISS");
			});
			putEdgeCache(locals, url, cacheable.clone());
			return cacheable;
		}
		return response;
	}

	return next();
});
