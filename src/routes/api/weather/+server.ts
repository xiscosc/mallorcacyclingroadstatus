import { inArea } from '$lib/area';
import { getForecast } from '$lib/server/weather';
import { summarizeDay, todayIso } from '$lib/weather';
import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const MAX_POINTS = 6;

/**
 * Day summaries for a few points on Mallorca: `?p=lat,lon[,ele];…&date=yyyy-MM-dd` (date
 * defaults to today). Only points on the island are served, so this isn't an open MET proxy.
 */
export const GET: RequestHandler = async ({ url, fetch, platform }) => {
	const date = url.searchParams.get('date') || todayIso();
	if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) error(400, 'Bad date');
	const points = (url.searchParams.get('p') ?? '')
		.split(';')
		.filter(Boolean)
		.map((p) => p.split(',').map(Number));
	if (
		points.length === 0 ||
		points.length > MAX_POINTS ||
		!points.every(
			(p) =>
				(p.length === 2 || p.length === 3) &&
				p.every(Number.isFinite) &&
				inArea([p[1], p[0]]) &&
				(p[2] === undefined || (p[2] >= -50 && p[2] <= 2000))
		)
	)
		error(400, 'Bad points');

	const cache = platform?.caches.default;
	const results = await Promise.all(
		points.map(async ([lat, lon, ele]) => {
			try {
				return summarizeDay(await getForecast(lat, lon, ele, { fetch, cache }), date);
			} catch {
				return undefined; // this point failed; the others may still be fine
			}
		})
	);
	if (results.every((r) => r === undefined)) error(502, 'Forecast unavailable');

	return json(
		{ date, points: results.map((summary) => summary ?? null) },
		{ headers: { 'Cache-Control': 'public, max-age=900' } }
	);
};
