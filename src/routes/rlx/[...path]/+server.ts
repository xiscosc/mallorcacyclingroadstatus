import type { RequestHandler } from './$types';

import { ANALYTICS_PROXY_PATH } from '$lib/analytics';

const API_HOST = 'eu.i.posthog.com';
const ASSET_HOST = 'eu-assets.i.posthog.com';

/**
 * Same-origin proxy to PostHog EU, following PostHog's Cloudflare Workers guide: SDK
 * assets and remote config (`/static`, `/array`) come from the asset host, everything else
 * goes to the ingestion host. The visitor's IP is forwarded only because PostHog's
 * cookieless mode needs it to compute its daily visitor hash; the project discards it.
 * Cookies never pass in either direction. Closed (404) until `POSTHOG_KEY` is set.
 */
// PostHog's paths end in `/` (`/e/`, `/flags/`): keep them as sent, don't 308 them away.
export const trailingSlash = 'ignore';

export const fallback: RequestHandler = async ({ request, url, platform, getClientAddress }) => {
	if (!platform?.env.POSTHOG_KEY) return new Response('Not found', { status: 404 });

	const path = url.pathname.slice(ANALYTICS_PROXY_PATH.length) || '/';
	const isAsset = path.startsWith('/static/') || path.startsWith('/array/');
	const target = new URL(`${path}${url.search}`, `https://${isAsset ? ASSET_HOST : API_HOST}`);

	const headers = new Headers(request.headers);
	headers.delete('cookie');
	headers.delete('host');
	// Capture v1 sends the project token as `Authorization: Bearer`; nothing else gets through.
	if (!headers.get('authorization')?.startsWith('Bearer ')) headers.delete('authorization');
	headers.set('x-forwarded-for', request.headers.get('cf-connecting-ip') ?? getClientAddress());

	const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
	const upstream = await fetch(target, {
		method: request.method,
		headers,
		body: hasBody ? await request.arrayBuffer() : undefined,
		redirect: 'manual'
	});

	const response = new Response(upstream.body, upstream);
	response.headers.delete('set-cookie');
	// `fetch` hands back the body already decoded, so the upstream encoding no longer applies.
	response.headers.delete('content-encoding');
	response.headers.delete('content-length');
	return response;
};
