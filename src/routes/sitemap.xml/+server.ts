import { CYCLING_ROAD_REGIONS } from '$lib/cycling-roads';
import { RACE_EVENTS } from '$lib/events';
import { CLIMBS, FAMOUS_ROUTES } from '$lib/famous-routes';
import { alternateLinks, pageUrl } from '$lib/seo';
import { locales } from '$lib/paraglide/runtime';
import type { RequestHandler } from './$types';

export const prerender = true;

const ROUTES: Array<{ path: string; changefreq: string; priority: string }> = [
	{ path: '/', changefreq: 'hourly', priority: '1.0' },
	{ path: '/where-to-ride', changefreq: 'daily', priority: '0.9' },
	// Famous routes only once their data is built (`scripts/build-famous-routes.ts`).
	...(FAMOUS_ROUTES.length ? [{ path: '/routes', changefreq: 'daily', priority: '0.8' }] : []),
	...FAMOUS_ROUTES.map((r) => ({
		path: `/routes/${r.slug}`,
		changefreq: 'daily',
		priority: '0.8'
	})),
	{ path: '/climbs', changefreq: 'daily', priority: '0.8' },
	...CLIMBS.map((c) => ({ path: `/climbs/${c.slug}`, changefreq: 'daily', priority: '0.8' })),
	{ path: '/regions', changefreq: 'daily', priority: '0.7' },
	...CYCLING_ROAD_REGIONS.map((r) => ({
		path: `/regions/${r.id}`,
		changefreq: 'daily',
		priority: '0.7'
	})),
	{ path: '/events', changefreq: 'daily', priority: '0.7' },
	...RACE_EVENTS.map((e) => ({ path: `/events/${e.slug}`, changefreq: 'daily', priority: '0.7' })),
	{ path: '/support', changefreq: 'monthly', priority: '0.5' }
];

export const GET: RequestHandler = () => {
	// No per-page modification dates are available. A build or request date would be misleading.
	const urls = ROUTES.flatMap(({ path, changefreq, priority }) => {
		const alternates = alternateLinks(path)
			.map(
				({ locale, href }) =>
					`		<xhtml:link rel="alternate" hreflang="${locale}" href="${href}" />`
			)
			.join('\n');
		return locales.map(
			(locale) => `	<url>
		<loc>${pageUrl(path, locale)}</loc>
		<changefreq>${changefreq}</changefreq>
		<priority>${priority}</priority>
${alternates}
	</url>`
		);
	}).join('\n');

	const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>`;

	return new Response(xml, {
		headers: {
			'Content-Type': 'application/xml; charset=utf-8',
			'Cache-Control': 'public, max-age=0, must-revalidate'
		}
	});
};
