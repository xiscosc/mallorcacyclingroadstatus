import { PLACEMENTS, RACE_SLUG, isOneOf, type Partner } from '$lib/analytics';
import { captureServer } from '$lib/server/analytics';
import type { RequestHandler } from './$types';

const UTM = { utm_source: 'mallorcacyclingroads.cc', utm_medium: 'referral' };

/** Fixed destinations, so `/go` can never be used to redirect anywhere else. */
const HOMES: Record<Partner, string> = {
	catalina: 'https://www.catalinamallorca.com/',
	mallorcaruns: 'https://www.mallorcaruns.com/'
};

/**
 * Counts a click on a partner link, then sends the visitor on with our UTM tags:
 * `/go/catalina`, `/go/mallorcaruns`, `/go/mallorcaruns/race/<slug>`, each with
 * `?from=<placement>`. Only real browser navigations are counted (crawlers and link
 * previews rarely send `Sec-Fetch-Mode: navigate`); everyone is redirected.
 */
export const GET: RequestHandler = ({ params, url, request, platform }) => {
	const parts = (params.path ?? '').split('/').filter(Boolean);
	const [partner, kind, slug] = parts;

	let destination: URL;
	let race: string | undefined;
	if (parts.length === 1 && (partner === 'catalina' || partner === 'mallorcaruns')) {
		destination = new URL(HOMES[partner]);
	} else if (
		parts.length === 3 &&
		partner === 'mallorcaruns' &&
		kind === 'race' &&
		RACE_SLUG.test(slug)
	) {
		race = slug;
		destination = new URL(`/races/${slug}/`, HOMES.mallorcaruns);
	} else {
		return new Response('Not found', { status: 404 });
	}
	for (const [k, v] of Object.entries(UTM)) destination.searchParams.set(k, v);

	if (request.headers.get('sec-fetch-mode') === 'navigate') {
		const from = url.searchParams.get('from');
		captureServer(platform, {
			event: 'partner_click',
			partner: partner as Partner,
			placement: isOneOf(PLACEMENTS, from) ? from : undefined,
			race
		});
	}

	return new Response(null, {
		status: 302,
		headers: { location: destination.href, 'cache-control': 'no-store' }
	});
};
