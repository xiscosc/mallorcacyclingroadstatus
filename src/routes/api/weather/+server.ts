import { inArea } from '$lib/area';
import { isPlausibleHeight } from '$lib/geo';
import { getForecast, type ForecastPoint } from '$lib/server/weather';
import { summarizeDay, todayIso } from '$lib/weather';
import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const MAX_POINTS = 6;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Day summaries for a few points on Mallorca: `?p=lat,lon[,ele];…&date=yyyy-MM-dd` (date
 * defaults to today). Only points on the island are served, so this isn't an open MET proxy.
 */
export const GET: RequestHandler = async ({ url, fetch, platform }) => {
	const date = url.searchParams.get('date') || todayIso();
	if (!ISO_DATE.test(date)) error(400, 'Bad date');
	const points = parsePoints(url.searchParams.get('p') ?? '');
	if (!points) error(400, 'Bad points');

	const ctx = { fetch, cache: platform?.caches.default };
	const results = await Promise.all(
		points.map((point) =>
			getForecast(point, ctx)
				.then((forecast) => summarizeDay(forecast, date))
				.catch(() => undefined)
		)
	);
	// A point that failed is undefined; the others may still be fine.
	if (results.every((r) => r === undefined)) error(502, 'Forecast unavailable');

	return json(
		{ date, points: results.map((summary) => summary ?? null) },
		{ headers: { 'Cache-Control': 'public, max-age=900' } }
	);
};

/** `lat,lon[,ele];…` as forecast points; null unless there are 1–6, all on the island. */
function parsePoints(param: string): ForecastPoint[] | null {
	const parts = param
		.split(';')
		.filter(Boolean)
		.map((p) => p.split(',').map(Number));
	if (parts.length === 0 || parts.length > MAX_POINTS) return null;
	const points: ForecastPoint[] = [];
	for (const [lat, lon, altitude, ...rest] of parts) {
		const valid =
			rest.length === 0 &&
			[lat, lon].every(Number.isFinite) &&
			inArea([lon, lat]) &&
			(altitude === undefined || (Number.isFinite(altitude) && isPlausibleHeight(altitude)));
		if (!valid) return null;
		points.push({ lat, lon, ...(altitude !== undefined && { altitude }) });
	}
	return points;
}
