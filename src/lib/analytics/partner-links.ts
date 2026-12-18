import { RACE_SLUG, type Partner, type Placement } from './events';

/**
 * Same-origin links that count a partner click (`src/routes/go/[...path]/+server.ts`) and
 * then redirect to the partner. Build partner links with these, never by hand.
 */
export function partnerHref(partner: Partner, placement: Placement): string {
	return `/go/${partner}?from=${placement}`;
}

/**
 * The same for a Mallorca Runs race page (`url` as stored on the incident). Falls back to
 * the URL itself when it isn't a race page we can rebuild, so the rider still lands there.
 */
export function raceHref(url: string, placement: Placement): string {
	const slug = raceSlugOf(url);
	return slug ? `/go/mallorcaruns/race/${slug}?from=${placement}` : url;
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
