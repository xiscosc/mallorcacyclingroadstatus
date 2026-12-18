import { DOMParser } from '@xmldom/xmldom';
import { IncidentType, type Incident } from '../src/lib/incidents';
import {
	findAffectedIncidents,
	incidentSpans,
	parseGpxDocument,
	type ParsedGpx
} from '../src/lib/gpx';
import { expect, test } from 'bun:test';
import { CLIMB_DEFS, FAMOUS_ROUTE_DEFS } from '../src/lib/famous-routes/catalog';
import { buildProfile } from '../src/lib/elevation';
import { inArea } from '../src/lib/area';
import { isPlausibleHeight } from '../src/lib/geo';
import meta from '../src/lib/famous-routes/data/meta.json';

const tracks = [
	...FAMOUS_ROUTE_DEFS.map(({ slug }) => slug),
	...CLIMB_DEFS.map(({ slug }) => `climb-${slug}`)
];

for (const id of tracks) {
	test(`${id} has a usable map and matching altitude profile`, async () => {
		const file = Bun.file(new URL(`../src/lib/famous-routes/data/${id}.gpx`, import.meta.url));
		const doc = new DOMParser().parseFromString(await file.text(), 'application/xml');
		const geometry = parseGpxDocument(doc);
		const elevations = geometry.elevations!;
		expect(geometry.coordinates.every(inArea)).toBe(true);
		expect(elevations).toHaveLength(geometry.coordinates.length);
		expect(elevations.every((e) => e !== null && isPlausibleHeight(e))).toBe(true);

		const profile = buildProfile(geometry)!;
		expect(meta[id as keyof typeof meta]).toMatchObject({
			distanceM: Math.round(profile.distanceM),
			gainM: Math.round(profile.gainM),
			maxM: Math.round(profile.maxM)
		});
		if (id.startsWith('climb-')) {
			expect(elevations.at(-1)!).toBeGreaterThan(elevations[0]!);
			expect(profile.maxM - elevations.at(-1)!).toBeLessThan(20);
		}
	});
}

test('closure checks and profile bands agree on both passes of a road', async () => {
	const road: [number, number][] = Array.from({ length: 50 }, (_, i) => [2.7 + i / 1000, 39.8]);
	const incident: Incident = {
		id: 'test',
		providerName: 'test',
		roadName: 'test',
		isClosed: true,
		isRestricted: false,
		hasTrafficCuts: false,
		onlyClosedOnWeekDays: false,
		type: IncidentType.Maintenance,
		coordinates: [road],
		meta: {}
	};
	const ride: ParsedGpx = {
		coordinates: [
			[2.68, 39.8],
			[2.7165, 39.8001],
			[2.7489, 39.8],
			[2.8, 39.8],
			[2.8, 39.9],
			[2.7165, 39.7999],
			[2.68, 39.8]
		]
	};
	expect(await findAffectedIncidents(ride, [incident])).toEqual([incident]);
	expect(incidentSpans(ride, incident)).toEqual([
		[1, 2],
		[5, 5]
	]);
});
