import { RACE_SLUG, type Partner } from './events';

const UTM = { utm_source: 'mallorcacyclingroads.cc', utm_medium: 'referral' };

const HOMES: Record<Partner, string> = {
	catalina: 'https://www.catalinamallorca.com/',
	mallorcaruns: 'https://www.mallorcaruns.com/'
};

/**
 * A partner's page with our UTM tags, linked straight to so search engines see the link
 * (Mallorca Runs asked for that). Clicks are counted in the browser with a `partner_click`
 * event. Build partner links with this, never by hand.
 *
 * `raceUrl` is a Mallorca Runs race page as stored on the incident; without one this is
 * the partner's home page.
 */
export function partnerLink(partner: Partner, raceUrl?: string): { href: string; race?: string } {
	const race = raceUrl === undefined ? undefined : raceSlugOf(raceUrl);
	// A race URL we can't rebuild is kept as is, so the rider still lands there.
	if (raceUrl !== undefined && !race) return { href: raceUrl };
	const href = new URL(race ? `/races/${race}/` : '/', HOMES[partner]);
	for (const [name, value] of Object.entries(UTM)) href.searchParams.set(name, value);
	return { href: href.href, race };
}

function raceSlugOf(url: string): string | undefined {
	const slug = pathnameOf(url)?.match(/^\/races\/([^/]+)\/?$/)?.[1];
	return slug && RACE_SLUG.test(slug) ? slug : undefined;
}

function pathnameOf(url: string): string | undefined {
	try {
		return new URL(url).pathname;
	} catch {
		return undefined;
	}
}
