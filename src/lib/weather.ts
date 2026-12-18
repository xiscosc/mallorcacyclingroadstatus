import { DateTime } from 'luxon';
import { cumulativeDistances, nearestIndex, type Profile } from './elevation';
import type { WeatherSpot } from './weather-spots';

/**
 * Weather from MET Norway's Locationforecast 2.0 (CC BY 4.0), fetched and cached by the worker
 * (`$lib/server/weather`) and summarised here, so the server pages and the browser agree.
 */

/** One forecast step, normalised from Locationforecast's `timeseries`. */
export type ForecastStep = {
	/** ISO time (UTC). */
	time: string;
	tempC?: number;
	windKmh?: number;
	gustKmh?: number;
	/** Degrees the wind blows from (0 = north). */
	windFrom?: number;
	/** The period after `time` this step's precipitation and symbol cover: 1 or 6 hours. */
	periodH?: 1 | 6;
	precipMm?: number;
	/** Chance of precipitation in that period, in %. Not served everywhere. */
	precipChance?: number;
	symbol?: string;
	tempMaxC?: number;
	tempMinC?: number;
};

export type Forecast = { updatedAt: string; steps: ForecastStep[] };

/** A named spot's day summary; null when its forecast failed or doesn't reach the day. */
export type SpotWeather = { spot: WeatherSpot; summary: DaySummary | null };

export type DaySummary = {
	date: string;
	tempMinC: number;
	tempMaxC: number;
	precipMm: number;
	precipChance?: number;
	windKmh: number;
	windMaxKmh: number;
	gustKmh?: number;
	/** Main wind direction over the day (vector mean), degrees it blows from. */
	windFrom: number;
	symbol?: string;
};

export const ZONE = 'Europe/Madrid';
/** Riding hours the day summary covers, local time. */
const DAY_START_H = 6;
const DAY_END_H = 20;

export const todayIso = () => DateTime.now().setZone(ZONE).toISODate()!;

/**
 * Summarises the riding hours (06:00–20:00 Madrid) of `date`; null when the forecast doesn't
 * reach that day yet (or it is past).
 */
export function summarizeDay(forecast: Forecast, date: string): DaySummary | null {
	const day = DateTime.fromISO(date, { zone: ZONE });
	if (!day.isValid) return null;
	const from = day.set({ hour: DAY_START_H }).toMillis();
	const to = day.set({ hour: DAY_END_H }).toMillis();
	const steps = forecast.steps
		.map((s) => ({ ...s, t: Date.parse(s.time) }))
		.filter((s) => s.t >= from && s.t < to);
	const instants = steps.filter((s) => s.tempC !== undefined);
	if (instants.length === 0) return null;

	const temps = instants.map((s) => s.tempC!);
	for (const s of steps) {
		if (s.tempMaxC !== undefined) temps.push(s.tempMaxC);
		if (s.tempMinC !== undefined) temps.push(s.tempMinC);
	}

	// Precipitation: walk the periods in order so a 6-hour block isn't counted with its hours.
	let precipMm = 0;
	let precipChance: number | undefined;
	let coveredUntil = -Infinity;
	for (const s of steps) {
		if (!s.periodH || s.t < coveredUntil) continue;
		precipMm += s.precipMm ?? 0;
		if (s.precipChance !== undefined) precipChance = Math.max(precipChance ?? 0, s.precipChance);
		coveredUntil = s.t + s.periodH * 3_600_000;
	}

	const winds = instants.filter((s) => s.windKmh !== undefined);
	const gusts = instants.flatMap((s) => (s.gustKmh === undefined ? [] : [s.gustKmh]));
	let [vx, vy] = [0, 0];
	for (const s of winds) {
		const rad = ((s.windFrom ?? 0) * Math.PI) / 180;
		vx += Math.sin(rad) * s.windKmh!;
		vy += Math.cos(rad) * s.windKmh!;
	}

	return {
		date,
		tempMinC: Math.min(...temps),
		tempMaxC: Math.max(...temps),
		precipMm: Math.round(precipMm * 10) / 10,
		...(precipChance !== undefined && { precipChance }),
		windKmh: winds.length ? winds.reduce((a, s) => a + s.windKmh!, 0) / winds.length : 0,
		windMaxKmh: Math.max(0, ...winds.map((s) => s.windKmh!)),
		...(gusts.length && { gustKmh: Math.max(...gusts) }),
		windFrom: (Math.round((Math.atan2(vx, vy) * 180) / Math.PI) + 360) % 360,
		symbol: middaySymbol(steps)
	};
}

/** The symbol for the period nearest 13:00 local, the heart of a riding day. */
function middaySymbol(steps: (ForecastStep & { t: number })[]): string | undefined {
	let best: string | undefined;
	let bestD = Infinity;
	for (const s of steps) {
		if (!s.symbol || !s.periodH) continue;
		const mid = s.t + (s.periodH * 3_600_000) / 2;
		const local = DateTime.fromMillis(mid, { zone: ZONE });
		const d = Math.abs(local.hour + local.minute / 60 - 13);
		if (d < bestD) [best, bestD] = [s.symbol, d];
	}
	return best;
}

/** Summaries for each day from today that the forecast covers, up to `days`. */
export function summarizeDays(forecast: Forecast, days = 7): DaySummary[] {
	const today = DateTime.now().setZone(ZONE).startOf('day');
	return Array.from({ length: days }, (_, i) =>
		summarizeDay(forecast, today.plus({ days: i }).toISODate()!)
	).filter((d): d is DaySummary => d !== null);
}

/** The weather families our icons and labels cover, from MET's `symbol_code`. */
export type WeatherKind = 'clear' | 'fair' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'thunder';

export function weatherKind(symbol: string | undefined): WeatherKind | undefined {
	if (!symbol) return undefined;
	if (symbol.includes('thunder')) return 'thunder';
	if (symbol.includes('snow') || symbol.includes('sleet')) return 'snow';
	if (symbol.includes('rain')) return 'rain';
	if (symbol.includes('fog')) return 'fog';
	if (symbol.startsWith('clearsky')) return 'clear';
	if (symbol.startsWith('fair') || symbol.startsWith('partlycloudy')) return 'fair';
	if (symbol.startsWith('cloudy')) return 'cloudy';
	return undefined;
}

/** 16-point compass name for a direction the wind blows from. */
export function compass(deg: number): string {
	const names = [
		'N',
		'NNE',
		'NE',
		'ENE',
		'E',
		'ESE',
		'SE',
		'SSE',
		'S',
		'SSW',
		'SW',
		'WSW',
		'W',
		'WNW',
		'NW',
		'NNW'
	];
	return names[Math.round(deg / 22.5) % 16];
}

/** A point on a route to forecast: lng/lat plus its height when known. */
export type WeatherPoint = {
	lng: number;
	lat: number;
	ele?: number;
	label: { kind: 'start' | 'finish' | 'top' | 'km'; km: number };
};

/** Points closer than this along the route add nothing at the model's ~9 km resolution. */
const MIN_GAP_M = 5000;
const MAX_POINTS = 5;

/**
 * A few spots along a route to forecast: start, highest point, finish, then evenly spaced
 * kilometres, at least 5 km apart and five at most.
 */
export function samplePoints(
	coordinates: [number, number][],
	profile: Profile | null
): WeatherPoint[] {
	if (coordinates.length === 0) return [];
	const distances = profile?.distances ?? cumulativeDistances(coordinates);
	const total = distances[distances.length - 1];
	const ele = (i: number) =>
		profile ? Math.round(profile.samples[sampleAt(profile, distances[i])].elevationM) : undefined;
	const at = (i: number, kind: WeatherPoint['label']['kind']): WeatherPoint & { m: number } => ({
		lng: coordinates[i][0],
		lat: coordinates[i][1],
		...(profile && { ele: ele(i) }),
		label: { kind, km: Math.round(distances[i] / 1000) },
		m: distances[i]
	});
	const picked = [at(0, 'start')];
	const add = (p: WeatherPoint & { m: number }) => {
		if (picked.length >= MAX_POINTS) return;
		if (picked.every((q) => Math.abs(q.m - p.m) >= MIN_GAP_M)) picked.push(p);
	};
	if (profile) add(at(profile.highestIndex, 'top'));
	add(at(coordinates.length - 1, 'finish'));
	for (let k = 1; k < 8; k++) {
		const target = (total * k) / 8;
		add(at(nearestIndex(distances, target), 'km'));
	}
	return picked.sort((a, b) => a.m - b.m).map(({ m: _m, ...p }) => p);
}

function sampleAt(profile: Profile, meters: number) {
	return Math.min(profile.samples.length - 1, Math.round(meters / profile.step));
}

/** `lat,lon[,ele]` joined by `;`, as `/api/weather?p=` takes them. */
export const encodePoints = (points: Pick<WeatherPoint, 'lat' | 'lng' | 'ele'>[]) =>
	points
		.map((p) =>
			[p.lat.toFixed(3), p.lng.toFixed(3), ...(p.ele === undefined ? [] : [p.ele])].join(',')
		)
		.join(';');
