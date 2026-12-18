import { buildProfile, type Profile } from '../src/lib/elevation';
import type { LngLat } from '../src/lib/geo';
import { START_NAME, type ClimbDef, type FamousRouteDef } from '../src/lib/famous-routes/catalog';

type Track = { coordinates: LngLat[]; elevations: number[] };

function trackName(def: FamousRouteDef | ClimbDef) {
	if ('name' in def) return def.name;
	const destination = {
		'sa-calobra': 'Sa Calobra & Lluc',
		formentor: 'Cap de Formentor',
		'puig-major': 'Puig Major & Sóller',
		coast: 'Costa de Tramuntana',
		randa: 'Randa & Cura',
		'randa-south': 'Randa & Campos',
		'sant-salvador': 'Sant Salvador',
		'south-coast': 'Cap de ses Salines',
		llevant: 'Llevant'
	}[def.family];
	return `${START_NAME[def.start]} – ${destination}`;
}

export function asGpx(def: FamousRouteDef | ClimbDef, track: Track) {
	const name = trackName(def).replaceAll('&', '&amp;').replaceAll('<', '&lt;');
	const points = track.coordinates.map(
		([lng, lat], index) =>
			`<trkpt lat="${lat}" lon="${lng}"><ele>${track.elevations[index]}</ele></trkpt>`
	);
	return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="mallorcacyclingroads.cc" xmlns="http://www.topografix.com/GPX/1/1">
<metadata><name>${name}</name><copyright author="OpenStreetMap contributors"><license>https://opendatacommons.org/licenses/odbl/</license></copyright></metadata>
<trk><name>${name}</name><trkseg>
${points.join('\n')}
</trkseg></trk>
</gpx>
`;
}

// A small elevation preview per ride keeps the picker independent of GPX downloads.
function preview({ samples, maxM, minM }: Profile) {
	const height = Math.max(1, maxM - minM);
	return Array.from({ length: 64 }, (_, i) => {
		const sample = samples[Math.round((i * (samples.length - 1)) / 63)];
		return `${i},${Math.round((24 * (maxM - sample.elevationM)) / height)}`;
	}).join(' ');
}

export function trackStats(track: Track, isClimb: boolean) {
	const profile = buildProfile(track);
	if (!profile) throw new Error('Invalid elevation profile');
	const { distanceM, gainM, maxM, samples } = profile;
	const stats = {
		distanceM: Math.round(distanceM),
		gainM: Math.round(gainM),
		maxM: Math.round(maxM),
		preview: preview(profile)
	};
	if (!isClimb) return stats;
	const rise = samples.at(-1)!.elevationM - samples[0].elevationM;
	return {
		...stats,
		avgGrade: rise / distanceM,
		maxGrade: Math.max(...samples.map((sample) => sample.grade))
	};
}
