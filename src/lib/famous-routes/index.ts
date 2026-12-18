import { m } from '$lib/paraglide/messages';
import {
	CLIMB_DEFS,
	FAMOUS_ROUTE_DEFS,
	type ClimbDef,
	type FamousRouteDef,
	type RouteFamily,
	type RouteStart
} from './catalog';
import meta from './data/meta.json';

export * from './catalog';

type RouteStats = { distanceM: number; gainM: number; maxM: number; roads: string[] };
type ClimbStats = RouteStats & { avgGrade: number; maxGrade: number };
export type Geometry = { coordinates: [number, number][]; elevations: number[] };

const stats = meta as Record<string, RouteStats | ClimbStats | undefined>;
const geometry = import.meta.glob<Geometry>(['./data/*.json', '!./data/meta.json'], {
	import: 'default'
});

export type FamousRoute = FamousRouteDef & RouteStats;
export type Climb = ClimbDef & { stats: ClimbStats | null };

/** Only routes whose data has been built (`scripts/build-famous-routes.ts`) are offered. */
export const FAMOUS_ROUTES: FamousRoute[] = FAMOUS_ROUTE_DEFS.flatMap((def) => {
	const s = stats[def.slug];
	return s ? [{ ...def, ...s }] : [];
});

export const CLIMBS: Climb[] = CLIMB_DEFS.map((def) => ({
	...def,
	stats: (stats[`climb-${def.slug}`] as ClimbStats | undefined) ?? null
}));

export const famousRoute = (slug: string) => FAMOUS_ROUTES.find((r) => r.slug === slug);
export const climb = (slug: string) => CLIMBS.find((c) => c.slug === slug);

/** A route's or climb's geometry (`climb-<slug>` for climbs); null when it isn't built. */
export function loadGeometry(slug: string): Promise<Geometry | null> {
	const load = geometry[`./data/${slug}.json`];
	return load ? load() : Promise.resolve(null);
}

const FAMILY_NAME: Record<RouteFamily, () => string> = {
	'sa-calobra': m.famous_sa_calobra_name,
	formentor: m.famous_formentor_name,
	'puig-major': m.famous_puig_major_name,
	coast: m.famous_coast_name
};
const FAMILY_DESCRIPTION: Record<RouteFamily, () => string> = {
	'sa-calobra': m.famous_sa_calobra_description,
	formentor: m.famous_formentor_description,
	'puig-major': m.famous_puig_major_description,
	coast: m.famous_coast_description
};
const START_NAME: Record<RouteStart, string> = { pollenca: 'Pollença', palma: 'Palma' };

export const routeName = (r: Pick<FamousRouteDef, 'family' | 'start'>) =>
	m.famous_route_name({ route: FAMILY_NAME[r.family](), start: START_NAME[r.start] });
export const routeDescription = (r: Pick<FamousRouteDef, 'family'>) =>
	FAMILY_DESCRIPTION[r.family]();
