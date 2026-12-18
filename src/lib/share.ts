/**
 * Shared routes are saved in KV for 3 days (`$lib/server/shares`) and open at `/share/<id>`.
 */

type LngLat = [number, number];

/** What a share saves. */
export type StoredShare = {
	/** The route, simplified to `SIMPLIFY_M`. */
	coordinates: LngLat[];
	name?: string;
	/** Ride date, `yyyy-MM-dd`. */
	date?: string;
	/** Set when the route came from Strava: the share page checks it but doesn't draw it. */
	strava?: { routeId: string };
	/**
	 * Height in metres per point of `coordinates` (null where the source had none). Left out
	 * for Strava routes: their data isn't shown to anyone but the athlete (Strava API terms).
	 */
	elevations?: (number | null)[];
};

/** Simplification tolerance: well inside the route checker's 25 m. */
const SIMPLIFY_M = 10;
/** Shared routes are refilled to this spacing before checking (see `densify`). */
export const DENSIFY_M = 20;
/** A long, twisty ride simplifies to a few thousand points; this leaves room to spare. */
const MAX_POINTS = 20_000;
const MAX_NAME = 80;

/** ~1 m: more digits only make the saved JSON bigger. */
const round = (n: number) => Math.round(n * 1e5) / 1e5;

export function toStoredShare(
	route: { name?: string; coordinates: LngLat[]; elevations?: (number | null)[] },
	date: string,
	stravaRouteId: string | null
): StoredShare {
	const name = route.name?.trim().slice(0, MAX_NAME);
	const kept = simplifyIndices(route.coordinates, SIMPLIFY_M);
	const elevations = !stravaRouteId && route.elevations;
	return {
		coordinates: kept.map((i) => [round(route.coordinates[i][0]), round(route.coordinates[i][1])]),
		...(name && { name }),
		...(date && { date }),
		...(stravaRouteId && { strava: { routeId: stravaRouteId } }),
		...(elevations && {
			elevations: kept.map((i) => {
				const e = elevations[i];
				return e === null || e === undefined ? null : Math.round(e);
			})
		})
	};
}

/** Checks a share posted by a client before it's saved; null when any field is off. */
export function parseStoredShare(value: unknown): StoredShare | null {
	if (typeof value !== 'object' || value === null) return null;
	const { coordinates, name, date, strava, elevations } = value as Record<string, unknown>;
	if (
		!Array.isArray(coordinates) ||
		coordinates.length < 2 ||
		coordinates.length > MAX_POINTS ||
		!coordinates.every(isLngLat)
	)
		return null;
	if (name !== undefined && (typeof name !== 'string' || name.length > MAX_NAME)) return null;
	if (date !== undefined && (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)))
		return null;
	const routeId = (strava as { routeId?: unknown } | null | undefined)?.routeId;
	// Strava ids are digits (see `parseStravaUrl`), and this one ends up in a strava.com link.
	if (strava !== undefined && (typeof routeId !== 'string' || !/^\d+$/.test(routeId))) return null;
	if (
		elevations !== undefined &&
		(strava !== undefined ||
			!Array.isArray(elevations) ||
			elevations.length !== coordinates.length ||
			!elevations.every(isElevation))
	)
		return null;
	// Rebuilt field by field, so nothing else the client sent gets saved.
	return {
		coordinates,
		...(name !== undefined && { name }),
		...(date !== undefined && { date }),
		...(typeof routeId === 'string' && { strava: { routeId } }),
		...(elevations !== undefined && { elevations: elevations as (number | null)[] })
	};
}

/** Below the Dead Sea or above the Alps is junk; Mallorca tops out at 1,445 m. */
const isElevation = (e: unknown) =>
	e === null || (typeof e === 'number' && Number.isFinite(e) && e >= -50 && e <= 2000);

const isLngLat = (p: unknown): p is LngLat =>
	Array.isArray(p) &&
	p.length === 2 &&
	typeof p[0] === 'number' &&
	typeof p[1] === 'number' &&
	Math.abs(p[0]) <= 180 &&
	Math.abs(p[1]) <= 90;

/** Local metres around Mallorca: plenty accurate at island scale. */
export const toXY = ([lng, lat]: LngLat): LngLat => [
	lng * 111_320 * Math.cos((39.6 * Math.PI) / 180),
	lat * 110_540
];

/** Douglas–Peucker: drops points that stay within `tolerance` metres of the simplified line. */
export function simplify(coords: LngLat[], tolerance: number): LngLat[] {
	return simplifyIndices(coords, tolerance).map((i) => coords[i]);
}

/** `simplify`, returning the indices it keeps, so per-point data (heights) can follow. */
export function simplifyIndices(coords: LngLat[], tolerance: number): number[] {
	if (coords.length < 3) return coords.map((_, i) => i);
	const xy = coords.map(toXY);
	const keep = new Uint8Array(coords.length);
	keep[0] = keep[coords.length - 1] = 1;
	const stack: [number, number][] = [[0, coords.length - 1]];
	while (stack.length) {
		const [a, b] = stack.pop()!;
		let maxD = 0;
		let idx = -1;
		for (let i = a + 1; i < b; i++) {
			const d = segmentDistance(xy[i], xy[a], xy[b]);
			if (d > maxD) [maxD, idx] = [d, i];
		}
		if (maxD > tolerance) {
			keep[idx] = 1;
			stack.push([a, idx], [idx, b]);
		}
	}
	const kept: number[] = [];
	for (let i = 0; i < coords.length; i++) if (keep[i]) kept.push(i);
	return kept;
}

function segmentDistance([px, py]: LngLat, [ax, ay]: LngLat, [bx, by]: LngLat): number {
	const dx = bx - ax;
	const dy = by - ay;
	const len2 = dx * dx + dy * dy;
	const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
	return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

/**
 * Adds points so none are more than `step` metres apart. The route checker measures from track
 * points, so the long straight segments simplification leaves could otherwise skip a closure.
 * Heights, when present, are interpolated along with positions.
 */
export function densify(
	route: { coordinates: LngLat[]; elevations?: (number | null)[] },
	step: number
): { coordinates: LngLat[]; elevations?: (number | null)[] } {
	const { coordinates: coords, elevations: ele } = route;
	const out: LngLat[] = [];
	const outEle: (number | null)[] = [];
	for (let i = 0; i < coords.length - 1; i++) {
		const [a, b] = [coords[i], coords[i + 1]];
		const [ax, ay] = toXY(a);
		const [bx, by] = toXY(b);
		const n = Math.ceil(Math.hypot(bx - ax, by - ay) / step);
		const [ea, eb] = [ele?.[i] ?? null, ele?.[i + 1] ?? null];
		for (let k = 0; k < n; k++) {
			out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
			outEle.push(ea === null ? null : eb === null ? ea : ea + ((eb - ea) * k) / n);
		}
	}
	if (coords.length) {
		out.push(coords[coords.length - 1]);
		outEle.push(ele?.[coords.length - 1] ?? null);
	}
	return { coordinates: out, ...(ele && { elevations: outEle }) };
}
