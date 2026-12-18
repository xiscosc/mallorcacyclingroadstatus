import {
	summarizeDay,
	summarizeDays,
	type DaySummary,
	type Forecast,
	type ForecastStep,
	type SpotWeather
} from '$lib/weather';
import type { WeatherSpot } from '$lib/weather-spots';

/**
 * MET Norway Locationforecast 2.0 (`/complete`), free including commercial use under CC BY 4.0.
 * Their terms ask for an identifying User-Agent, at most 4 decimals in coordinates, and caching
 * that honours `Expires`; they set a 3-hour minimum for locations outside the Nordic area.
 * Docs: https://docs.api.met.no/doc/locationforecast/HowTO
 */
const ENDPOINT = 'https://api.met.no/weatherapi/locationforecast/2.0/complete';
const USER_AGENT = 'mallorcacyclingroads.cc (+https://mallorcacyclingroads.cc/support)';
const MIN_FRESH_MS = 3 * 60 * 60 * 1000;
/** Stale entries stay this long so they can be revalidated with If-Modified-Since. */
const KEEP_S = 24 * 60 * 60;
const CACHE_PREFIX = 'https://cache.internal/metno/';

type Ctx = { fetch: typeof globalThis.fetch; cache?: Cache };

type Details = Record<string, number | undefined>;
type Period = { summary?: { symbol_code?: string }; details?: Details };
type MetResponse = {
	properties?: {
		meta?: { updated_at?: string; units?: Record<string, string> };
		timeseries?: Array<{
			time: string;
			data?: {
				instant?: { details?: Details };
				next_1_hours?: Period;
				next_6_hours?: Period;
			};
		}>;
	};
};

/** ~1 km: enough for a ~9 km model, and it makes nearby requests share a cache entry. */
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Where to forecast; `altitude` in metres sharpens the temperature when known. */
export type ForecastPoint = { lat: number; lon: number; altitude?: number };

/** The forecast for a point, from the edge cache when it's still fresh. */
export async function getForecast(point: ForecastPoint, ctx: Ctx): Promise<Forecast> {
	const params = new URLSearchParams({
		lat: String(round2(point.lat)),
		lon: String(round2(point.lon))
	});
	if (point.altitude !== undefined) params.set('altitude', String(Math.round(point.altitude)));
	const key = `${CACHE_PREFIX}?${params}`;

	const cached = await ctx.cache?.match(key);
	if (cached && Number(cached.headers.get('x-fresh-until') ?? 0) > Date.now()) {
		return (await cached.json()) as Forecast;
	}

	const lastModified = cached?.headers.get('x-last-modified') || undefined;
	const res = await ctx.fetch(`${ENDPOINT}?${params}`, {
		headers: {
			'User-Agent': USER_AGENT,
			...(cached && lastModified && { 'If-Modified-Since': lastModified })
		}
	});

	let forecast: Forecast;
	if (res.status === 304 && cached) forecast = (await cached.json()) as Forecast;
	else if (res.ok) forecast = normalize((await res.json()) as MetResponse);
	// MET is down or throttling us: an old forecast beats none.
	else if (cached) return (await cached.json()) as Forecast;
	else throw new Error(`MET Norway forecast failed (${res.status})`);

	await ctx.cache?.put(
		key,
		new Response(JSON.stringify(forecast), { headers: cacheHeaders(res, lastModified) })
	);
	return forecast;
}

/**
 * Headers for the cached copy: fresh until MET's `Expires`, but at least `MIN_FRESH_MS` as their
 * terms ask, and the `Last-Modified` to revalidate with.
 */
function cacheHeaders(res: Response, previousLastModified: string | undefined) {
	const expires = Date.parse(res.headers.get('Expires') ?? '');
	const freshUntil = Math.max(Number.isFinite(expires) ? expires : 0, Date.now() + MIN_FRESH_MS);
	return {
		'Content-Type': 'application/json',
		'Cache-Control': `public, max-age=${KEEP_S}`,
		'x-fresh-until': String(freshUntil),
		'x-last-modified': res.headers.get('Last-Modified') ?? previousLastModified ?? ''
	};
}

/** Converts a wind value to km/h using the unit MET declares for it. */
function toKmh(value: number | undefined, unit: string | undefined): number | undefined {
	if (value === undefined) return undefined;
	if (unit === 'm/s') return value * 3.6;
	if (unit === 'km/h') return value;
	if (unit === 'knots' || unit === 'kn') return value * 1.852;
	return undefined;
}

export function normalize(body: MetResponse): Forecast {
	const units = body.properties?.meta?.units ?? {};
	const steps = (body.properties?.timeseries ?? []).map((t): ForecastStep => {
		const now = t.data?.instant?.details ?? {};
		const period: [1 | 6, Period] | undefined = t.data?.next_1_hours
			? [1, t.data.next_1_hours]
			: t.data?.next_6_hours
				? [6, t.data.next_6_hours]
				: undefined;
		const d = period?.[1].details ?? {};
		const step: ForecastStep = { time: t.time };
		const set = <K extends keyof ForecastStep>(k: K, v: ForecastStep[K] | undefined) => {
			if (v !== undefined && (typeof v !== 'number' || Number.isFinite(v))) step[k] = v;
		};
		set('tempC', now.air_temperature);
		set('windKmh', toKmh(now.wind_speed, units.wind_speed));
		set('gustKmh', toKmh(now.wind_speed_of_gust, units.wind_speed_of_gust));
		set('windFrom', now.wind_from_direction);
		if (period) {
			set('periodH', period[0]);
			set('precipMm', d.precipitation_amount);
			set('precipChance', d.probability_of_precipitation);
			set('symbol', period[1].summary?.symbol_code);
			set('tempMaxC', d.air_temperature_max);
			set('tempMinC', d.air_temperature_min);
		}
		return step;
	});
	return { updatedAt: body.properties?.meta?.updated_at ?? new Date().toISOString(), steps };
}

/** Day summaries for named spots; a spot whose forecast fails gets `summary: null`. */
export function forecastSpots(
	spots: WeatherSpot[],
	date: string,
	ctx: Ctx
): Promise<SpotWeather[]> {
	return Promise.all(
		spots.map(async (spot) => ({
			spot,
			summary: await getForecast(spot, ctx)
				.then((f) => summarizeDay(f, date))
				.catch(() => null)
		}))
	);
}

/** Day-by-day summaries for a spot, from today, as far as the forecast reaches (a week). */
export async function forecastDays(spot: WeatherSpot, ctx: Ctx): Promise<DaySummary[]> {
	try {
		return summarizeDays(await getForecast(spot, ctx));
	} catch {
		return [];
	}
}
