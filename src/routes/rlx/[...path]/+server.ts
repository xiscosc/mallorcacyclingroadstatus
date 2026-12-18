import {
	ANALYTICS_PROXY_PATH,
	POSTHOG_API_ORIGIN,
	POSTHOG_ASSET_ORIGIN
} from '$lib/analytics/config';
import type { RequestHandler } from './$types';

/**
 * Same-origin proxy to PostHog EU, following PostHog's Cloudflare Workers guide. The
 * visitor's IP is forwarded because PostHog's cookieless visitor hash needs it (the project
 * discards it). Our own cookies never pass in either direction. 404 until `POSTHOG_KEY` is set.
 */

// PostHog's paths end in `/` (`/e/`, `/flags/`): keep them as sent, don't 308 them away.
export const trailingSlash = 'ignore';

export const fallback: RequestHandler = async ({ request, url, platform, getClientAddress }) => {
	if (!platform?.env.POSTHOG_KEY) return new Response('Not found', { status: 404 });

	const clientIp = request.headers.get('cf-connecting-ip') ?? getClientAddress();
	const upstream = await fetch(posthogUrl(url), {
		method: request.method,
		headers: forwardedHeaders(request.headers, clientIp),
		body: hasBody(request) ? await request.arrayBuffer() : undefined,
		redirect: 'manual'
	});
	return withoutCookies(upstream);
};

/** SDK code and remote config come from the asset host; everything else goes to ingestion. */
function posthogUrl(url: URL): URL {
	const path = url.pathname.slice(ANALYTICS_PROXY_PATH.length) || '/';
	const isAsset = path.startsWith('/static/') || path.startsWith('/array/');
	return new URL(`${path}${url.search}`, isAsset ? POSTHOG_ASSET_ORIGIN : POSTHOG_API_ORIGIN);
}

function forwardedHeaders(incoming: Headers, clientIp: string): Headers {
	const headers = new Headers(incoming);
	headers.delete('cookie');
	headers.delete('host');
	// Capture v1 sends the project token as `Authorization: Bearer`; nothing else gets through.
	if (!headers.get('authorization')?.startsWith('Bearer ')) headers.delete('authorization');
	headers.set('x-forwarded-for', clientIp);
	return headers;
}

function hasBody(request: Request): boolean {
	return request.method !== 'GET' && request.method !== 'HEAD';
}

function withoutCookies(upstream: Response): Response {
	const response = new Response(upstream.body, upstream);
	response.headers.delete('set-cookie');
	// `fetch` hands back the body already decoded, so the upstream encoding no longer applies.
	response.headers.delete('content-encoding');
	response.headers.delete('content-length');
	return response;
}
