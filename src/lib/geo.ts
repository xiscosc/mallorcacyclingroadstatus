/** Route geometry shared by parsing, sharing, the altitude profile and the weather. */

export type LngLat = [number, number];

/** Height in metres per route point; null where the source had none. */
export type Heights = (number | null)[];

/** A route's points, with a height per point when the source has them. */
export type RouteLine = { coordinates: LngLat[]; elevations?: Heights };

/** Local metres around Mallorca: plenty accurate at island scale. */
export const toXY = ([lng, lat]: LngLat): LngLat => [
	lng * 111_320 * Math.cos((39.6 * Math.PI) / 180),
	lat * 110_540
];

/** A source's height value, or null when it isn't a usable number. */
export const heightOrNull = (value: unknown): number | null =>
	typeof value === 'number' && Number.isFinite(value) ? value : null;

/** Below the Dead Sea or above the Alps is junk; Mallorca tops out at 1,445 m. */
export const isPlausibleHeight = (value: number) => value >= -50 && value <= 2000;

/** `{ elevations }` to spread into a route, or nothing when no point has a height. */
export const withHeights = (elevations: Heights): { elevations?: Heights } =>
	elevations.some((e) => e !== null) ? { elevations } : {};
