import { PLACEMENTS, RACE_SLUG, isOneOf, type Partner } from '$lib/analytics/events';
import { captureServer, requestTarget } from '$lib/server/analytics';
import type { RequestHandler } from './$types';

const UTM = { utm_source: 'mallorcacyclingroads.cc', utm_medium: 'referral' };

/** Fixed destinations, so `/go` can never be used to redirect anywhere else. */
const HOMES: Record<Partner, string> = {
	catalina: 'https://www.catalinamallorca.com/',
	mallorcaruns: 'https://www.mallorcaruns.com/'
};

interface PartnerLink {
	partner: Partner;
	race?: string;
}

/**
 * Counts a click on a partner link, then sends the visitor on with our UTM tags:
 * `/go/catalina`, `/go/mallorcaruns`, `/go/mallorcaruns/race/<slug>`, each with
 * `?from=<placement>`. Everyone is redirected, but only real browser navigations are
 * counted: crawlers and link previews rarely send `Sec-Fetch-Mode: navigate`.
 */
export const GET: RequestHandler = (event) => {
	const { params, url, request } = event;
	const link = parsePartnerLink(params.path ?? '');
	if (!link) return new Response('Not found', { status: 404 });

	if (request.headers.get('sec-fetch-mode') === 'navigate') {
		const from = url.searchParams.get('from');
		captureServer(requestTarget(event), {
			event: 'partner_click',
			...link,
			placement: isOneOf(PLACEMENTS, from) ? from : undefined
		});
	}

	return new Response(null, {
		status: 302,
		headers: { location: destinationOf(link).href, 'cache-control': 'no-store' }
	});
};

function parsePartnerLink(path: string): PartnerLink | undefined {
	const parts = path.split('/').filter(Boolean);
	const [partner, kind, race] = parts;
	if (parts.length === 1 && isPartner(partner)) return { partner };
	if (parts.length === 3 && partner === 'mallorcaruns' && kind === 'race' && RACE_SLUG.test(race)) {
		return { partner, race };
	}
	return undefined;
}

function isPartner(value: string): value is Partner {
	return Object.hasOwn(HOMES, value);
}

function destinationOf({ partner, race }: PartnerLink): URL {
	const destination = new URL(race ? `/races/${race}/` : '/', HOMES[partner]);
	for (const [name, value] of Object.entries(UTM)) destination.searchParams.set(name, value);
	return destination;
}
