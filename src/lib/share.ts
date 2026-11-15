/**
 * Share links carry the whole route in the URL (nothing is stored server-side):
 * `/share?t=<route>&d=<yyyy-MM-dd>&n=<name>`. The route is simplified, then written as
 * zigzag deltas at precision 4 (~10 m), like a Google encoded polyline. Deflating it on top only
 * saved ~6% on real routes (the deltas are already dense), so the length comes from precision.
 */

type LngLat = [number, number];

// Letters and digits only: WhatsApp ends a link at its first `-`, so base64url's `-`/`_` cut
// shared routes short. Each value is written in base 31, little-endian: the first 31 symbols
// end a value, the other 31 mark a digit with more to come (polyline's continuation bit).
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const BASE = 31;

/** Simplification tolerance: plus ~7 m of rounding, still inside the route checker's 25 m. */
const SIMPLIFY_M = 10;
const PRECISION = 1e4;
/** Shared routes are refilled to this spacing before checking (see `densify`). */
export const DENSIFY_M = 20;
/** Upper bound on decoded points, so a crafted URL can't make the server or client grind. */
const MAX_POINTS = 5000;
const MAX_NAME = 80;

export type SharedRoute = { name?: string; coordinates: LngLat[]; date: string };

export function shareParams(route: { name?: string; coordinates: LngLat[] }, date: string) {
	const params = new URLSearchParams({ t: encodeRoute(simplify(route.coordinates, SIMPLIFY_M)) });
	if (date) params.set('d', date);
	// Last: a free-text name may hold characters link detectors stop at.
	const name = route.name?.trim().slice(0, MAX_NAME);
	if (name) params.set('n', name);
	return params;
}

/** Reads a share link's params; null when there is no route or it is malformed. */
export function readShare(params: URLSearchParams): SharedRoute | null {
	const t = params.get('t');
	const coordinates = t ? decodeRoute(t) : null;
	if (!coordinates || coordinates.length < 2) return null;
	const date = params.get('d') ?? '';
	return {
		name: params.get('n')?.trim().slice(0, MAX_NAME) || undefined,
		coordinates,
		date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : ''
	};
}

export function encodeRoute(coords: LngLat[]): string {
	let out = '';
	let prevLat = 0;
	let prevLng = 0;
	for (const [lng, lat] of coords) {
		const la = Math.round(lat * PRECISION);
		const lo = Math.round(lng * PRECISION);
		out += encodeValue(la - prevLat) + encodeValue(lo - prevLng);
		prevLat = la;
		prevLng = lo;
	}
	return out;
}

function encodeValue(n: number): string {
	let v = n < 0 ? -2 * n - 1 : 2 * n;
	let s = '';
	while (v >= BASE) {
		s += ALPHABET[BASE + (v % BASE)];
		v = Math.floor(v / BASE);
	}
	return s + ALPHABET[v];
}

export function decodeRoute(str: string): LngLat[] | null {
	const coords: LngLat[] = [];
	let i = 0;
	let lat = 0;
	let lng = 0;
	const next = (): number | null => {
		let result = 0;
		// Six digits cover any delta on Earth at precision 4 (31^6 > 2 × 3.6M).
		for (let mul = 1; mul <= BASE ** 5; mul *= BASE) {
			const b = i < str.length ? ALPHABET.indexOf(str[i++]) : -1;
			if (b < 0) return null;
			result += (b % BASE) * mul;
			if (b < BASE) return result % 2 ? -(result + 1) / 2 : result / 2;
		}
		return null;
	};
	while (i < str.length) {
		const dLat = next();
		const dLng = next();
		if (dLat === null || dLng === null || coords.length >= MAX_POINTS) return null;
		lat += dLat;
		lng += dLng;
		coords.push([lng / PRECISION, lat / PRECISION]);
	}
	return coords;
}

/** Local metres around Mallorca: plenty accurate at island scale. */
const toXY = ([lng, lat]: LngLat): LngLat => [
	lng * 111_320 * Math.cos((39.6 * Math.PI) / 180),
	lat * 110_540
];

/** Douglas–Peucker: drops points that stay within `tolerance` metres of the simplified line. */
export function simplify(coords: LngLat[], tolerance: number): LngLat[] {
	if (coords.length < 3) return coords;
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
	return coords.filter((_, i) => keep[i]);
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
 */
export function densify(coords: LngLat[], step: number): LngLat[] {
	const out: LngLat[] = [];
	for (let i = 0; i < coords.length - 1; i++) {
		const [a, b] = [coords[i], coords[i + 1]];
		const [ax, ay] = toXY(a);
		const [bx, by] = toXY(b);
		const n = Math.ceil(Math.hypot(bx - ax, by - ay) / step);
		for (let k = 0; k < n; k++)
			out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
	}
	if (coords.length) out.push(coords[coords.length - 1]);
	return out;
}
