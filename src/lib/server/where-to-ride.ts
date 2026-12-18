import { CYCLING_ROAD_REGIONS } from '$lib/cycling-roads';
import { FAMOUS_ROUTES, loadGeometry } from '$lib/famous-routes';
import type { Incident } from '$lib/incidents';
import { forecastSpots } from '$lib/server/weather';
import { roadsStatus, routeStatus } from '$lib/server/status';
import type { DaySummary } from '$lib/weather';
import { REGION_SPOT } from '$lib/weather-spots';

type Ctx = Parameters<typeof forecastSpots>[2];

export type RegionPick = {
	regionId: string;
	spotName: string;
	summary: DaySummary | null;
	/** Incidents on the region's roads that day (bus-only ones included). */
	incidents: number;
	blocked: boolean;
	score: number;
};

export type RoutePick = {
	slug: string;
	blocked: boolean;
	incidents: number;
	/** The roughest forecast among the regions it rides through. */
	summary: DaySummary | null;
	score: number;
};

/**
 * Lower is better. Built from the numbers alone: wind (gusts count a third), rain (amount and
 * chance), and the closures on the way. No hand-written "sheltered from" rules.
 */
function score(summary: DaySummary | null, incidents: number, blocked: boolean): number {
	if (!summary) return Infinity;
	return (
		summary.windKmh +
		(summary.gustKmh ?? summary.windMaxKmh) / 3 +
		summary.precipMm * 6 +
		(summary.precipChance ?? 0) / 5 +
		incidents * 4 +
		(blocked ? 40 : 0)
	);
}

/** Every cycling region, best first, for `date`. */
export async function rankRegions(
	incidents: Incident[],
	date: string,
	ctx: Ctx
): Promise<RegionPick[]> {
	const weather = await forecastSpots(
		CYCLING_ROAD_REGIONS.map((r) => REGION_SPOT[r.id]),
		date,
		ctx
	);
	return CYCLING_ROAD_REGIONS.map((region, i) => {
		const status = roadsStatus(incidents, region.roads, date);
		const { summary } = weather[i];
		return {
			regionId: region.id,
			spotName: weather[i].spot.name,
			summary,
			incidents: status.today.length,
			blocked: status.blocked,
			score: score(summary, status.today.length, status.blocked)
		};
	}).sort((a, b) => a.score - b.score);
}

/** The famous routes, rideable ones first, scored on the worst weather of their regions. */
export async function rankRoutes(
	incidents: Incident[],
	date: string,
	regions: RegionPick[]
): Promise<RoutePick[]> {
	const picks = await Promise.all(
		FAMOUS_ROUTES.map(async (route): Promise<RoutePick | null> => {
			const geometry = await loadGeometry(route.slug);
			if (!geometry) return null;
			const status = await routeStatus(incidents, geometry, date);
			const own = regions.filter((r) => route.regions.includes(r.regionId));
			const worst = own.reduce<RegionPick | undefined>(
				(a, r) => (!a || score(r.summary, 0, false) > score(a.summary, 0, false) ? r : a),
				undefined
			);
			const summary = worst?.summary ?? null;
			return {
				slug: route.slug,
				blocked: status.blocked,
				incidents: status.today.length,
				summary,
				score: score(summary, status.today.length, status.blocked)
			};
		})
	);
	return picks.filter((p): p is RoutePick => p !== null).sort((a, b) => a.score - b.score);
}
