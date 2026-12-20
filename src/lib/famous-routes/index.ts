import { m } from '$lib/paraglide/messages';
import {
	CLIMB_DEFS,
	FAMOUS_ROUTE_DEFS,
	type ClimbDef,
	type FamousRouteDef,
	type RouteFamily,
	START_NAME
} from './catalog';
import meta from './data/meta.json';

export * from './catalog';

type RouteStats = { distanceM: number; gainM: number; maxM: number; preview: string };
type ClimbStats = RouteStats & { avgGrade: number; maxGrade: number };

const stats = meta as Record<string, RouteStats | ClimbStats | undefined>;
const files = import.meta.glob<string>('./data/*.gpx', {
	query: '?raw',
	import: 'default'
});

export type FamousRoute = FamousRouteDef & RouteStats & { id: string };
export type Climb = ClimbDef & ClimbStats & { id: string };
export type CatalogTrack = FamousRoute | Climb;

// The id identifies the GPX file. The slug belongs to the public detail page.
export const FAMOUS_ROUTES: FamousRoute[] = FAMOUS_ROUTE_DEFS.flatMap((def) => {
	const id = def.slug;
	const data = stats[id];
	return data && hasGpx(id) ? [{ ...def, ...data, id }] : [];
});

export const CLIMBS: Climb[] = CLIMB_DEFS.flatMap((def) => {
	const id = `climb-${def.slug}`;
	const data = stats[id];
	return data && 'avgGrade' in data && hasGpx(id) ? [{ ...def, ...data, id }] : [];
});

export const famousRoute = (slug: string) => FAMOUS_ROUTES.find((r) => r.slug === slug);
export const climb = (slug: string) => CLIMBS.find((c) => c.slug === slug);
export const catalogTrack = (id: string) => famousRoute(id) ?? CLIMBS.find((c) => c.id === id);
export const trackName = (track: CatalogTrack) => ('name' in track ? track.name : routeName(track));

function hasGpx(id: string) {
	return `./data/${id}.gpx` in files;
}

export function loadCatalogGpx(id: string): Promise<string> {
	return files[`./data/${id}.gpx`]();
}

const FAMILY_NAME: Record<RouteFamily, () => string> = {
	'sa-calobra': m.famous_sa_calobra_name,
	formentor: m.famous_formentor_name,
	'puig-major': m.famous_puig_major_name,
	coast: m.famous_coast_name,
	randa: m.famous_randa_name,
	'randa-south': m.famous_randa_south_name,
	'sant-salvador': m.famous_sant_salvador_name,
	'south-coast': m.famous_south_coast_name,
	llevant: m.famous_llevant_name,
	orient: m.famous_orient_name,
	'sa-creu': m.famous_sa_creu_name,
	galilea: m.famous_galilea_name
};
const FAMILY_DESCRIPTION: Record<RouteFamily, () => string> = {
	'sa-calobra': m.famous_sa_calobra_description,
	formentor: m.famous_formentor_description,
	'puig-major': m.famous_puig_major_description,
	coast: m.famous_coast_description,
	randa: m.famous_randa_description,
	'randa-south': m.famous_randa_south_description,
	'sant-salvador': m.famous_sant_salvador_description,
	'south-coast': m.famous_south_coast_description,
	llevant: m.famous_llevant_description,
	orient: m.famous_orient_description,
	'sa-creu': m.famous_sa_creu_description,
	galilea: m.famous_galilea_description
};
export const familyName = (family: RouteFamily) => FAMILY_NAME[family]();

const startsWithVowel = (word: string) => /^[aeiouàèéíòóú]/i.test(word);

/** Catalan elides "de" before a vowel ("des d'Alcúdia"); other locales use the same text for both. */
export const routeName = (r: Pick<FamousRouteDef, 'family' | 'start'>) => {
	const start = START_NAME[r.start];
	const name = startsWithVowel(start) ? m.famous_route_name_elided : m.famous_route_name;
	return name({ route: FAMILY_NAME[r.family](), start });
};
export const routeDescription = (r: Pick<FamousRouteDef, 'family'>) =>
	FAMILY_DESCRIPTION[r.family]();
