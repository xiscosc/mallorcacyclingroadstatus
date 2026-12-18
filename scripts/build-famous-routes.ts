/**
 * Builds the famous routes and climbs (`src/lib/famous-routes/data/`) by routing hand-picked
 * waypoints on BRouter (https://brouter.de, OSM roads © OpenStreetMap contributors, ODbL;
 * SRTM heights). Run by hand when waypoints change, then commit the output:
 *
 *   bun scripts/build-famous-routes.ts [slug…]
 *
 * Waypoints are approximate (BRouter snaps them to the nearest road). BRouter reports OSM way
 * tags such as `highway` and `tunnel` but no road numbers or names, so the guard rejects
 * motorways (bikes are banned on Ma-1, Ma-13, Ma-19, Ma-20, Ma-30) and long tunnels (the Sóller
 * tunnel); the roads listed per route come from the catalog. Look at every route on the map
 * before committing.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { CLIMB_DEFS, FAMOUS_ROUTE_DEFS } from '../src/lib/famous-routes/catalog';
import { inArea } from '../src/lib/area';
import { buildProfile, type Profile } from '../src/lib/elevation';
import type { LngLat } from '../src/lib/geo';
import { simplifyIndices } from '../src/lib/share';
const OUT = new URL('../src/lib/famous-routes/data/', import.meta.url);
const BROUTER = 'https://brouter.de/brouter';

// Towns: centre squares. Passes and the lighthouse: on the road. All [lng, lat].
const P = {
	pollenca: [3.0158, 39.877],
	portPollenca: [3.085, 39.905],
	palma: [2.648, 39.5675],
	formentorLighthouse: [3.21161, 39.96105], // farsdebalears.com
	saCalobra: [2.8044, 39.8508],
	saCalobraTurn: [2.8385, 39.8205],
	lluc: [2.8853, 39.8226],
	caimari: [2.892, 39.782],
	inca: [2.912, 39.721],
	soller: [2.715, 39.7667],
	collDeSoller: [2.7105, 39.7405],
	bunyola: [2.699, 39.697],
	puigMajorTunnel: [2.787, 39.8005],
	collSaBatalla: [2.894, 39.8035],
	collOrient: [2.7455, 39.7195],
	alaro: [2.7917, 39.7044],
	andratx: [2.421, 39.575],
	estellencs: [2.481, 39.653],
	banyalbufar: [2.513, 39.688],
	valldemossa: [2.6225, 39.7106],
	esgleieta: [2.629, 39.646],
	deia: [2.648, 39.748],
	mirador: [3.126, 39.925]
} satisfies Record<string, LngLat>;

const ROUTE_WAYPOINTS: Record<string, LngLat[]> = {
	'sa-calobra-from-pollenca': [P.pollenca, P.saCalobraTurn, P.saCalobra, P.lluc, P.pollenca],
	'sa-calobra-from-palma': [P.palma, P.inca, P.caimari, P.saCalobra, P.lluc, P.caimari, P.palma],
	'formentor-from-pollenca': [P.pollenca, P.portPollenca, P.formentorLighthouse, P.pollenca],
	'formentor-from-palma': [P.palma, P.inca, P.pollenca, P.formentorLighthouse, P.palma],
	'puig-major-from-pollenca': [P.pollenca, P.lluc, P.puigMajorTunnel, P.soller, P.pollenca],
	'puig-major-from-palma': [
		P.palma,
		P.collDeSoller,
		P.soller,
		P.puigMajorTunnel,
		P.caimari,
		P.palma
	],
	'coast-from-pollenca': [P.pollenca, P.soller, P.deia, P.valldemossa, P.banyalbufar, P.andratx],
	'coast-from-palma': [P.palma, P.andratx, P.estellencs, P.banyalbufar, P.valldemossa, P.palma]
};

/** Foot → summit. */
const CLIMB_WAYPOINTS: Record<string, LngLat[]> = {
	'sa-calobra': [P.saCalobra, P.saCalobraTurn],
	'puig-major': [P.soller, P.puigMajorTunnel],
	'coll-de-soller': [P.soller, P.collDeSoller],
	'cap-de-formentor': [P.portPollenca, P.mirador],
	'coll-de-sa-batalla': [P.caimari, P.collSaBatalla],
	'coll-d-orient': [P.bunyola, P.collOrient],
	valldemossa: [P.esgleieta, P.valldemossa]
};

const MOTORWAY = new Set(['motorway', 'motorway_link']);
/** Mountain-road tunnels are short; the Sóller tunnel (banned for bikes) is about 3 km. */
const MAX_TUNNEL_M = 1000;

type Routed = {
	coordinates: LngLat[];
	elevations: number[];
	/** OSM `highway` values along the route. */
	highways: Set<string>;
	/** Length of the longest run of stretches tagged `tunnel=yes`, in metres. */
	longestTunnelM: number;
};

async function brouter(points: LngLat[]): Promise<Routed> {
	const url = `${BROUTER}?lonlats=${points.map((p) => p.join(',')).join('|')}&profile=fastbike&alternativeidx=0&format=geojson`;
	const res = await fetch(url, {
		headers: { 'User-Agent': 'mallorcacyclingroads.cc route builder' }
	});
	if (!res.ok) throw new Error(`BRouter ${res.status}: ${await res.text()}`);
	const body = (await res.json()) as {
		features: Array<{
			geometry: { coordinates: number[][] };
			properties: { messages?: string[][] };
		}>;
	};
	const feature = body.features[0];
	return {
		coordinates: feature.geometry.coordinates.map((c) => [c[0], c[1]] as LngLat),
		elevations: feature.geometry.coordinates.map((c) => c[2]),
		...roadsUsed(feature.properties.messages ?? [])
	};
}

/**
 * Road types and tunnels along a route, from BRouter's `messages` table: a header row, then one
 * row per stretch with its length (`Distance`, metres) and OSM tags (`WayTags`, `key=value`).
 * BRouter reports no road numbers or names.
 */
function roadsUsed([header, ...rows]: string[][]): Pick<Routed, 'highways' | 'longestTunnelM'> {
	const tagsCol = header?.indexOf('WayTags') ?? -1;
	const distCol = header?.indexOf('Distance') ?? -1;
	const highways = new Set<string>();
	let longestTunnelM = 0;
	let tunnelM = 0;
	for (const row of rows) {
		const tags = Object.fromEntries(
			(row[tagsCol] ?? '').split(' ').map((kv) => kv.split('=') as [string, string])
		);
		if (tags.highway) highways.add(tags.highway);
		tunnelM = tags.tunnel === 'yes' ? tunnelM + Number(row[distCol] ?? 0) : 0;
		longestTunnelM = Math.max(longestTunnelM, tunnelM);
	}
	return { highways, longestTunnelM };
}

function guard(slug: string, routed: Routed): void {
	const problems: string[] = [];
	if (routed.elevations.some((e) => typeof e !== 'number')) problems.push('missing heights');
	if (!routed.coordinates.every(inArea)) problems.push('leaves Mallorca');
	for (const h of routed.highways) if (MOTORWAY.has(h)) problems.push(`uses a ${h}`);
	if (routed.longestTunnelM >= MAX_TUNNEL_M)
		problems.push(`goes through a ${Math.round(routed.longestTunnelM)} m tunnel`);
	if (problems.length) throw new Error(`${slug}: ${problems.join(', ')}`);
}

/** Simplified to 10 m like shares; heights rounded to 1 m, positions to ~1 m. */
function compact(routed: Routed): { coordinates: LngLat[]; elevations: number[] } {
	const kept = simplifyIndices(routed.coordinates, 10);
	return {
		coordinates: kept.map(
			(i) => routed.coordinates[i].map((n) => Math.round(n * 1e5) / 1e5) as LngLat
		),
		elevations: kept.map((i) => Math.round(routed.elevations[i]))
	};
}

/** Routes, checks and writes one route or climb; returns its stats and profile. */
async function build(slug: string, waypoints: LngLat[], roads: readonly string[]) {
	const routed = await brouter(waypoints);
	guard(slug, routed);
	const geometry = compact(routed);
	await writeFile(new URL(`${slug}.json`, OUT), JSON.stringify(geometry) + '\n');
	const profile = buildProfile(geometry)!;
	const stats = {
		distanceM: Math.round(profile.distanceM),
		gainM: Math.round(profile.gainM),
		maxM: Math.round(profile.maxM),
		// From the catalog: BRouter doesn't report road numbers.
		roads: [...roads]
	};
	console.log(
		slug,
		`${(stats.distanceM / 1000).toFixed(1)} km`,
		`+${stats.gainM} m`,
		`top ${stats.maxM} m`,
		[...routed.highways].join(','),
		`longest tunnel ${Math.round(routed.longestTunnelM)} m`
	);
	return { stats, profile };
}

/** Foot-to-summit average grade and the steepest sample step, as fractions (3 decimals). */
function climbGrades(profile: Profile): { avgGrade: number; maxGrade: number } {
	const rise = profile.samples.at(-1)!.elevationM - profile.samples[0].elevationM;
	const round3 = (n: number) => Math.round(n * 1000) / 1000;
	return {
		avgGrade: round3(rise / profile.distanceM),
		maxGrade: round3(Math.max(...profile.samples.map((s) => s.grade)))
	};
}

const only = new Set(process.argv.slice(2));
const wanted = (slug: string) => only.size === 0 || only.has(slug);
await mkdir(OUT, { recursive: true });
const meta: Record<string, unknown> = {};
for (const def of FAMOUS_ROUTE_DEFS) {
	if (!wanted(def.slug)) continue;
	meta[def.slug] = (await build(def.slug, ROUTE_WAYPOINTS[def.slug], def.roads)).stats;
}
for (const def of CLIMB_DEFS) {
	const slug = `climb-${def.slug}`;
	if (!wanted(slug)) continue;
	const { stats, profile } = await build(slug, CLIMB_WAYPOINTS[def.slug], def.roads);
	meta[slug] = { ...stats, ...climbGrades(profile) };
}
// Merge so a partial run (slugs given) keeps the others.
const metaUrl = new URL('meta.json', OUT);
const previous = await Bun.file(metaUrl)
	.json()
	.catch(() => ({}));
await writeFile(metaUrl, JSON.stringify({ ...previous, ...meta }, null, '\t') + '\n');
