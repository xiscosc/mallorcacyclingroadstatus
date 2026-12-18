import { toXY, type Heights, type LngLat, type RouteLine } from './geo';

/** A climb found in the profile: indices are into `Profile.samples`. */
export type Climb = {
	from: number;
	to: number;
	/** Metres along the route where it starts and ends. */
	startM: number;
	endM: number;
	lengthM: number;
	gainM: number;
	/** Average grade, as a fraction (0.07 = 7 %). */
	avgGrade: number;
	/** Steepest stretch of one sample step, as a fraction. */
	maxGrade: number;
	topM: number;
};

/** The route resampled every `step` metres along its length. */
export type Sample = { distanceM: number; elevationM: number; grade: number };

export type Profile = {
	/** Cumulative distance per original track point, in metres. */
	distances: number[];
	samples: Sample[];
	step: number;
	distanceM: number;
	gainM: number;
	lossM: number;
	minM: number;
	maxM: number;
	/** Index of the highest track point. */
	highestIndex: number;
	climbs: Climb[];
};

/** At least 1 km at 3 % on average counts as a climb. */
const CLIMB_MIN_M = 1000;
const CLIMB_MIN_GRADE = 0.03;
/** A dip deeper than this ends a climb. */
const CLIMB_DIP_M = 10;
/** Ups and downs smaller than this are noise, not gain. */
const HYSTERESIS_M = 3;
/** Heights are averaged over this many metres either side before measuring. */
const SMOOTH_M = 100;
const MAX_SAMPLES = 600;

/** Cumulative distance in metres for each point of a route. */
export function cumulativeDistances(coords: LngLat[]): number[] {
	const out: number[] = Array.from({ length: coords.length });
	let total = 0;
	let prev = coords.length ? toXY(coords[0]) : [0, 0];
	for (let i = 0; i < coords.length; i++) {
		const xy = toXY(coords[i]);
		total += Math.hypot(xy[0] - prev[0], xy[1] - prev[1]);
		out[i] = total;
		prev = xy;
	}
	return out;
}

/** Fills gaps in the heights by distance, taking the nearest known value at the ends. */
function fillGaps(elevations: Heights, distances: number[]): number[] | null {
	const known = elevations.flatMap((e, i) => (e === null ? [] : [i]));
	if (known.length < 2) return null;
	const out: number[] = Array.from({ length: elevations.length });
	let k = 0;
	for (let i = 0; i < elevations.length; i++) {
		while (k < known.length - 1 && known[k + 1] <= i) k++;
		const a = known[k];
		const b = known[Math.min(k + 1, known.length - 1)];
		if (i <= known[0]) out[i] = elevations[known[0]]!;
		else if (i >= known[known.length - 1]) out[i] = elevations[known[known.length - 1]]!;
		else if (a === b || distances[b] === distances[a]) out[i] = elevations[a]!;
		else {
			const t = (distances[i] - distances[a]) / (distances[b] - distances[a]);
			out[i] = elevations[a]! + (elevations[b]! - elevations[a]!) * t;
		}
	}
	return out;
}

/** Height at `m` metres along the route, interpolated between track points. */
function heightAt(m: number, distances: number[], heights: number[]): number {
	const i = indexAtDistance(distances, m);
	if (i >= distances.length - 1 || distances[i] >= m) return heights[i];
	const span = distances[i + 1] - distances[i];
	const t = span ? (m - distances[i]) / span : 0;
	return heights[i] + (heights[i + 1] - heights[i]) * t;
}

/** Last track point at or before `m` metres (binary search). */
export function indexAtDistance(distances: number[], m: number): number {
	let lo = 0;
	let hi = distances.length - 1;
	while (lo < hi) {
		const mid = (lo + hi + 1) >> 1;
		if (distances[mid] <= m) lo = mid;
		else hi = mid - 1;
	}
	return lo;
}

/** Track point closest to `m` metres along the route. */
export function nearestIndex(distances: number[], m: number): number {
	const i = indexAtDistance(distances, m);
	if (i < distances.length - 1 && distances[i + 1] - m < m - distances[i]) return i + 1;
	return i;
}

/** Index of the profile sample nearest `meters` along the route. */
export function sampleIndexAt(profile: Profile, meters: number): number {
	return Math.min(profile.samples.length - 1, Math.round(meters / profile.step));
}

/**
 * Builds the altitude profile of a route; null when it carries no heights. The resampled,
 * smoothed series drives gain, grades and climbs, so GPS noise doesn't add phantom metres.
 */
export function buildProfile(route: RouteLine): Profile | null {
	if (!route.elevations || route.elevations.length !== route.coordinates.length) return null;
	const distances = cumulativeDistances(route.coordinates);
	const heights = fillGaps(route.elevations, distances);
	const distanceM = distances[distances.length - 1] ?? 0;
	if (!heights || distanceM < 100) return null;

	const step = Math.max(25, distanceM / MAX_SAMPLES);
	const smoothed = smooth(
		resample(distances, heights, step),
		Math.max(1, Math.round(SMOOTH_M / step))
	);
	if (smoothed.length < 2) return null;
	const samples = gradedSamples(smoothed, step, distanceM);
	const { highestIndex, minM } = extremes(heights);

	return {
		distances,
		samples,
		step,
		distanceM,
		...gainAndLoss(smoothed),
		minM,
		maxM: heights[highestIndex],
		highestIndex,
		climbs: findClimbs(samples, step)
	};
}

/** Heights every `step` metres along the route, from the first point to the last. */
function resample(distances: number[], heights: number[], step: number): number[] {
	const distanceM = distances[distances.length - 1];
	const count = Math.floor(distanceM / step) + 1;
	return Array.from({ length: count }, (_, i) =>
		heightAt(Math.min(i * step, distanceM), distances, heights)
	);
}

/** Each sample with its grade to the next one (the last takes the grade before it). */
function gradedSamples(heights: number[], step: number, distanceM: number): Sample[] {
	return heights.map((elevationM, i) => {
		const next = Math.min(i + 1, heights.length - 1);
		const from = next === i ? i - 1 : i;
		const grade = (heights[next] - heights[from]) / step;
		return { distanceM: Math.min(i * step, distanceM), elevationM, grade };
	});
}

/** Total climbing and descending, ignoring wiggles under `HYSTERESIS_M`. */
function gainAndLoss(heights: number[]): { gainM: number; lossM: number } {
	let gainM = 0;
	let lossM = 0;
	let ref = heights[0];
	for (const h of heights) {
		if (h - ref >= HYSTERESIS_M) {
			gainM += h - ref;
			ref = h;
		} else if (ref - h >= HYSTERESIS_M) {
			lossM += ref - h;
			ref = h;
		}
	}
	return { gainM, lossM };
}

/** The highest point's index and the lowest height. */
function extremes(heights: number[]): { highestIndex: number; minM: number } {
	let highestIndex = 0;
	let minM = Infinity;
	for (let i = 0; i < heights.length; i++) {
		if (heights[i] > heights[highestIndex]) highestIndex = i;
		if (heights[i] < minM) minM = heights[i];
	}
	return { highestIndex, minM };
}

/** Moving average over `radius` samples either side. */
function smooth(values: number[], radius: number): number[] {
	const prefix = [0];
	for (const v of values) prefix.push(prefix[prefix.length - 1] + v);
	return values.map((_, i) => {
		const a = Math.max(0, i - radius);
		const b = Math.min(values.length - 1, i + radius);
		return (prefix[b + 1] - prefix[a]) / (b - a + 1);
	});
}

/**
 * Walks the samples keeping the lowest start and the highest point since; a drop deeper than
 * `CLIMB_DIP_M` (or a new low) closes the candidate, which counts if it's long and steep enough.
 */
function findClimbs(samples: Sample[], step: number): Climb[] {
	const climbs: Climb[] = [];
	const h = (i: number) => samples[i].elevationM;
	let start = 0;
	let peak = 0;
	const close = () => {
		const lengthM = samples[peak].distanceM - samples[start].distanceM;
		const gainM = h(peak) - h(start);
		if (lengthM < CLIMB_MIN_M || gainM / lengthM < CLIMB_MIN_GRADE) return;
		let maxGrade = 0;
		for (let i = start; i < peak; i++) maxGrade = Math.max(maxGrade, (h(i + 1) - h(i)) / step);
		climbs.push({
			from: start,
			to: peak,
			startM: samples[start].distanceM,
			endM: samples[peak].distanceM,
			lengthM,
			gainM,
			avgGrade: gainM / lengthM,
			maxGrade,
			topM: h(peak)
		});
	};
	for (let i = 1; i < samples.length; i++) {
		if (h(i) < h(start)) {
			close();
			start = peak = i;
		} else if (h(i) >= h(peak)) {
			peak = i;
		} else if (h(peak) - h(i) > CLIMB_DIP_M) {
			close();
			start = peak = i;
		}
	}
	close();
	return climbs;
}
