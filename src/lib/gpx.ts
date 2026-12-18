import { gpx as gpxToGeoJson } from '@tmcw/togeojson';
import { heightOrNull, withHeights, type Heights, type LngLat } from './geo';
import pointToLineDistance from '@turf/point-to-line-distance';
import { lineString } from '@turf/helpers';
import type { Feature, LineString } from 'geojson';
import type { Incident } from '$lib/incidents';

export type ParsedGpx = {
	name?: string;
	/** Track points as [lng, lat]. */
	coordinates: [number, number][];
	/** Height in metres per track point (same index as `coordinates`), when the source has it. */
	elevations?: Heights;
};

type Bbox = [number, number, number, number]; // [minX, minY, maxX, maxY]

/** Parse the raw text of a GPX file into a flat list of track points. */
export function parseGpx(text: string): ParsedGpx {
	const doc = new DOMParser().parseFromString(text, 'application/xml');
	if (doc.querySelector('parsererror')) {
		throw new Error('Invalid GPX: XML parse error');
	}
	return parseGpxDocument(doc);
}

export function parseGpxDocument(doc: Parameters<typeof gpxToGeoJson>[0]): ParsedGpx {
	const fc = gpxToGeoJson(doc);
	const coords: [number, number][] = [];
	const elevations: Heights = [];
	let name: string | undefined;
	// togeojson puts a GPX <ele> in the third coordinate slot.
	const push = (c: number[]) => {
		coords.push([c[0], c[1]]);
		elevations.push(heightOrNull(c[2]));
	};
	for (const f of fc.features) {
		if (!name && typeof f.properties?.name === 'string') name = f.properties.name;
		const g = f.geometry;
		if (!g) continue;
		if (g.type === 'LineString') {
			for (const c of g.coordinates) push(c);
		} else if (g.type === 'MultiLineString') {
			for (const line of g.coordinates) for (const c of line) push(c);
		}
	}
	if (coords.length < 2) throw new Error('GPX contains no track points');
	return { name, coordinates: coords, ...withHeights(elevations) };
}

function bboxOf(coords: [number, number][]): Bbox {
	let minX = Infinity,
		minY = Infinity,
		maxX = -Infinity,
		maxY = -Infinity;
	for (const [x, y] of coords) {
		if (x < minX) minX = x;
		if (x > maxX) maxX = x;
		if (y < minY) minY = y;
		if (y > maxY) maxY = y;
	}
	return [minX, minY, maxX, maxY];
}

function bboxOverlaps(a: Bbox, b: Bbox, padDeg: number): boolean {
	return (
		a[0] - padDeg <= b[2] && a[2] + padDeg >= b[0] && a[1] - padDeg <= b[3] && a[3] + padDeg >= b[1]
	);
}

// On a long ride most points are far from the closure. Only run the geodesic
// distance calculation for nearby sections. Adjacent sections share an endpoint.
function nearRoad(lines: LngLat[][], toleranceMeters: number) {
	const segments = 16;
	// A degree of longitude spans over 80 km across Mallorca.
	const pad = toleranceMeters / 80_000 + 0.00001;
	const sections = lines.flatMap((line) => {
		const parts = [];
		for (let i = 0; i < line.length - 1; i += segments) {
			const points = line.slice(i, i + segments + 1);
			parts.push({ bounds: bboxOf(points), path: lineString(points) });
		}
		return parts;
	});
	return (point: LngLat) => {
		const [x, y] = point;
		for (const { bounds, path } of sections) {
			const [west, south, east, north] = bounds;
			if (x < west - pad || x > east + pad || y < south - pad || y > north + pad) continue;
			if (pointToLineDistance(point, path, { units: 'meters' }) <= toleranceMeters) return true;
		}
		return false;
	};
}

function isIncidentAffected(
	track: ParsedGpx,
	trackLine: Feature<LineString>,
	incident: Incident,
	trackBbox: Bbox,
	padDeg: number,
	toleranceMeters: number
): boolean {
	const lines = incident.coordinates.filter((line) => line.length >= 2);
	const allPoints = lines.flat();
	if (incident.location) allPoints.push(incident.location);
	if (allPoints.length === 0) return false;
	if (!bboxOverlaps(trackBbox, bboxOf(allPoints), padDeg)) return false;
	if (lines.length) return track.coordinates.some(nearRoad(lines, toleranceMeters));
	// PK markers come with an anchor point and no stretch — a route running past the
	// marker still has to be flagged. Measure the marker against the track *line*, not
	// against its vertices: consecutive GPX points sit tens of meters apart, so a route
	// can pass straight over the marker without sampling a vertex near it.
	if (incident.location) {
		return (
			pointToLineDistance(incident.location, trackLine, { units: 'meters' }) <= toleranceMeters
		);
	}
	return false;
}

/**
 * Return the subset of `incidents` whose geometry comes within `toleranceMeters`
 * of the GPX track. Yields to the event loop between chunks so the UI can paint
 * (keeps spinners animating on the main thread).
 */
export async function findAffectedIncidents(
	track: ParsedGpx,
	incidents: Incident[],
	toleranceMeters = 25,
	chunkSize = 10
): Promise<Incident[]> {
	if (track.coordinates.length < 2) return [];
	const trackBbox = bboxOf(track.coordinates);
	const trackLine = lineString(track.coordinates);
	// Rough degrees-per-meter at mid-latitudes: 1° latitude ≈ 111 km.
	const padDeg = toleranceMeters / 111000 + 0.0005;

	const affected: Incident[] = [];
	for (let i = 0; i < incidents.length; i++) {
		if (isIncidentAffected(track, trackLine, incidents[i], trackBbox, padDeg, toleranceMeters)) {
			affected.push(incidents[i]);
		}
		if ((i + 1) % chunkSize === 0) {
			await new Promise((r) => setTimeout(r, 0));
		}
	}
	return affected;
}

/** A run of consecutive track points, `[from, to]` inclusive. */
export type TrackSpan = [number, number];

/**
 * Where on the track an incident sits: the runs of track points within `toleranceMeters` of
 * its geometry (its anchor point when it has no stretch). Only worth running on incidents
 * already known to touch the track.
 */
export function incidentSpans(
	track: ParsedGpx,
	incident: Incident,
	toleranceMeters = 25
): TrackSpan[] {
	const lines = incident.coordinates.filter((line) => line.length >= 2);
	const near = lines.length
		? nearRoad(lines, toleranceMeters)
		: (pt: LngLat) =>
				!!incident.location && distanceMeters(pt, incident.location) <= toleranceMeters * 4;
	const spans: TrackSpan[] = [];
	track.coordinates.forEach((pt, i) => {
		if (!near(pt)) return;
		const last = spans[spans.length - 1];
		if (last && last[1] >= i - 2) last[1] = i;
		else spans.push([i, i]);
	});
	return spans;
}

/** Straight-line distance in metres, good enough at island scale. */
function distanceMeters(a: [number, number], b: [number, number]): number {
	const kx = 111_320 * Math.cos((a[1] * Math.PI) / 180);
	return Math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * 110_540);
}
