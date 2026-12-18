/**
 * Builds the famous routes and climbs (`src/lib/famous-routes/data/`) by routing hand-picked
 * waypoints on BRouter (https://brouter.de, OSM roads © OpenStreetMap contributors, ODbL;
 * SRTM heights). Run by hand when waypoints change, then commit the output:
 *
 *   bun scripts/build-famous-routes.ts [slug…]
 *
 * Waypoints are approximate (BRouter snaps them to the nearest road); the guard below is what
 * keeps a bad one out: a route must use every road its catalog entry names and none of the
 * roads bikes are banned from. Check the printed roads and distances before committing.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { CLIMB_DEFS, FAMOUS_ROUTE_DEFS } from '../src/lib/famous-routes/catalog';
import { inArea } from '../src/lib/area';
import { buildProfile } from '../src/lib/elevation';
import { simplifyIndices } from '../src/lib/share';

type LngLat = [number, number];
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

/** Bikes are banned on these (see the header of src/lib/cycling-roads.ts). */
const BANNED_REFS = ['Ma-1', 'Ma-13', 'Ma-19', 'Ma-20', 'Ma-30'];
const BANNED_TUNNEL = /t[uú]nel de (s[oó]ller|sa mola)/i;

type Routed = {
	coordinates: LngLat[];
	elevations: number[];
	refs: Set<string>;
	names: Set<string>;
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
	const coordinates = feature.geometry.coordinates.map((c) => [c[0], c[1]] as LngLat);
	const elevations = feature.geometry.coordinates.map((c) => c[2]);
	const [header, ...rows] = feature.properties.messages ?? [];
	const col = header?.indexOf('WayTags') ?? -1;
	const refs = new Set<string>();
	const names = new Set<string>();
	for (const row of rows) {
		const tags = Object.fromEntries(
			(row[col] ?? '').split(' ').map((kv) => kv.split('=') as [string, string])
		);
		if (tags.ref) for (const r of tags.ref.split(';')) refs.add(r.trim());
		if (tags.name) names.add(tags.name);
		if (tags.highway === 'motorway' || tags.highway === 'motorway_link') refs.add('<motorway>');
	}
	return { coordinates, elevations, refs, names };
}

function guard(slug: string, routed: Routed, mustUse: string[]): void {
	const problems: string[] = [];
	if (routed.elevations.some((e) => typeof e !== 'number')) problems.push('missing heights');
	if (!routed.coordinates.every(inArea)) problems.push('leaves Mallorca');
	for (const road of mustUse) if (!routed.refs.has(road)) problems.push(`misses ${road}`);
	for (const ref of routed.refs)
		if (BANNED_REFS.includes(ref) || ref === '<motorway>') problems.push(`uses banned ${ref}`);
	for (const name of routed.names) if (BANNED_TUNNEL.test(name)) problems.push(`uses ${name}`);
	if (problems.length) throw new Error(`${slug}: ${problems.join(', ')}`);
}

/** Simplified to 10 m like shares; heights rounded to 1 m, positions to ~1 m. */
async function write(slug: string, routed: Routed) {
	const kept = simplifyIndices(routed.coordinates, 10);
	const coordinates = kept.map((i) => routed.coordinates[i].map((n) => Math.round(n * 1e5) / 1e5));
	const elevations = kept.map((i) => Math.round(routed.elevations[i]));
	await writeFile(new URL(`${slug}.json`, OUT), JSON.stringify({ coordinates, elevations }) + '\n');
	const profile = buildProfile({ coordinates: coordinates as LngLat[], elevations })!;
	return {
		distanceM: Math.round(profile.distanceM),
		gainM: Math.round(profile.gainM),
		maxM: Math.round(profile.maxM),
		roads: [...routed.refs].filter((r) => r.startsWith('Ma-')).sort(),
		profile
	};
}

const only = new Set(process.argv.slice(2));
await mkdir(OUT, { recursive: true });
const meta: Record<string, unknown> = {};
for (const def of FAMOUS_ROUTE_DEFS) {
	if (only.size && !only.has(def.slug)) continue;
	const routed = await brouter(ROUTE_WAYPOINTS[def.slug]);
	guard(def.slug, routed, def.roads);
	const { profile: _p, ...stats } = await write(def.slug, routed);
	meta[def.slug] = stats;
	console.log(
		def.slug,
		`${(stats.distanceM / 1000).toFixed(1)} km`,
		`+${stats.gainM} m`,
		stats.roads.join(' ')
	);
}
for (const def of CLIMB_DEFS) {
	const slug = `climb-${def.slug}`;
	if (only.size && !only.has(slug)) continue;
	const routed = await brouter(CLIMB_WAYPOINTS[def.slug]);
	guard(slug, routed, def.roads);
	const { profile, ...stats } = await write(slug, routed);
	const avgGrade =
		(profile.samples.at(-1)!.elevationM - profile.samples[0].elevationM) / profile.distanceM;
	const maxGrade = Math.max(...profile.samples.map((s) => s.grade));
	meta[slug] = {
		...stats,
		avgGrade: Math.round(avgGrade * 1000) / 1000,
		maxGrade: Math.round(maxGrade * 1000) / 1000
	};
	console.log(
		slug,
		`${(stats.distanceM / 1000).toFixed(1)} km`,
		`${(avgGrade * 100).toFixed(1)} %`,
		stats.roads.join(' ')
	);
}
// Merge so a partial run (slugs given) keeps the others.
const metaUrl = new URL('meta.json', OUT);
const previous = await Bun.file(metaUrl)
	.json()
	.catch(() => ({}));
await writeFile(metaUrl, JSON.stringify({ ...previous, ...meta }, null, '\t') + '\n');
