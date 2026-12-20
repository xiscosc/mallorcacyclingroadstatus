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
import { asGpx, trackStats } from './catalog-gpx';
import type { LngLat } from '../src/lib/geo';
import { simplifyIndices } from '../src/lib/share';
const OUT = new URL('../src/lib/famous-routes/data/', import.meta.url);
const BROUTER = 'https://brouter.de/brouter';

// [longitude, latitude] on OSM roads, including the passes and the west portal of Monnàber.
const P = {
	alcudia: [3.114767, 39.852178],
	pollenca: [3.015629, 39.883307],
	calvia: [2.500339, 39.565818],
	portPollenca: [3.085185, 39.90974],
	palma: [2.648, 39.5675],
	formentorLighthouse: [3.211573, 39.961],
	saCalobra: [2.799124, 39.851027],
	collDelsReis: [2.817986, 39.827539],
	lluc: [2.885236, 39.820949],
	caimari: [2.902269, 39.768907],
	inca: [2.912945, 39.721852],
	soller: [2.706062, 39.770934],
	collDeSoller: [2.686241, 39.731161],
	puigMajorTunnel: [2.774505, 39.79035],
	collSaBatalla: [2.889688, 39.812465],
	collOrient: [2.775228, 39.736551],
	// Bunyola, where the Ma-2100 to Orient starts, and Coll d'Honor on it (OSM).
	bunyola: [2.699492, 39.696622],
	collHonor: [2.731342, 39.72723],
	orient: [2.759768, 39.734385],
	alaro: [2.792038, 39.708452],
	// Ma-1043 over Coll de sa Creu: its foot at sa Teulera, a hairpin (keeps BRouter off a
	// footpath shortcut) and the 384 m pass; Coll des Tords on the Ma-1016 and its foot at
	// Establiments. Ends taken from Climbfinder's climb profiles, checked against OSM.
	saCreuFoot: [2.60968, 39.57433],
	saCreuHairpin: [2.57892, 39.57878],
	collSaCreu: [2.56361, 39.58194],
	collTords: [2.55742, 39.5931],
	establiments: [2.6049, 39.62056],
	// Es Capdellà village, and Galilea's pass on the Ma-1032 (OSM).
	esCapdella: [2.470447, 39.578521],
	galilea: [2.504298, 39.607977],
	andratx: [2.421186, 39.574679],
	estellencs: [2.481122, 39.652833],
	banyalbufar: [2.513281, 39.687142],
	valldemossa: [2.621933, 39.711218],
	esgleieta: [2.640351, 39.655117],
	deia: [2.648588, 39.747658],
	mirador: [3.110557, 39.928818],
	felanitx: [3.1478, 39.4697],
	porreres: [3.0233, 39.5128],
	llucmajor: [2.8908, 39.4903],
	// Randa village, where the Ma-5018 up to Cura leaves the Ma-5017 (OSM).
	randaVillage: [2.915648, 39.526393],
	// Santuari de Cura, the top of the Puig de Randa (OSM).
	santuariCura: [2.92704, 39.52725],
	algaida: [2.8933, 39.5594],
	campos: [3.0178, 39.4308],
	colonia: [2.9992, 39.3167],
	capSalines: [3.0525, 39.267],
	santanyi: [3.1283, 39.3542],
	santSalvador: [3.1884, 39.4543],
	portocolom: [3.252, 39.4262],
	portoCristo: [3.3315, 39.5425],
	manacor: [3.2096, 39.5696],
	arta: [3.35, 39.6936],
	capdepera: [3.433, 39.704],
	calaRatjada: [3.4627, 39.7],
	sonServera: [3.3585, 39.6195],
	collVidriers: [3.4, 39.67]
} satisfies Record<string, LngLat>;

const ROUTE_WAYPOINTS: Record<string, LngLat[]> = {
	'sa-calobra-from-pollenca': [P.pollenca, P.saCalobra, P.lluc, P.pollenca],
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
	'coast-from-pollenca': [
		P.pollenca,
		P.puigMajorTunnel,
		P.soller,
		P.deia,
		P.valldemossa,
		P.banyalbufar,
		P.andratx
	],
	'sa-calobra-from-alcudia': [P.alcudia, P.pollenca, P.saCalobra, P.lluc, P.pollenca, P.alcudia],
	'formentor-from-alcudia': [
		P.alcudia,
		P.portPollenca,
		P.formentorLighthouse,
		P.pollenca,
		P.alcudia
	],
	'puig-major-from-alcudia': [
		P.alcudia,
		P.pollenca,
		P.lluc,
		P.puigMajorTunnel,
		P.soller,
		P.pollenca,
		P.alcudia
	],
	'coast-from-alcudia': [
		P.alcudia,
		P.pollenca,
		P.puigMajorTunnel,
		P.soller,
		P.deia,
		P.valldemossa,
		P.banyalbufar,
		P.andratx
	],
	'coast-from-palma': [
		P.palma,
		P.calvia,
		P.andratx,
		P.estellencs,
		P.banyalbufar,
		P.valldemossa,
		P.palma
	],
	'randa-from-palma': [
		P.palma,
		P.llucmajor,
		P.randaVillage,
		P.santuariCura,
		P.randaVillage,
		P.algaida,
		P.palma
	],
	'randa-from-felanitx': [
		P.felanitx,
		P.porreres,
		P.randaVillage,
		P.santuariCura,
		P.randaVillage,
		P.porreres,
		P.felanitx
	],
	'randa-south-from-palma': [
		P.palma,
		P.llucmajor,
		P.randaVillage,
		P.santuariCura,
		P.randaVillage,
		P.porreres,
		P.campos,
		P.llucmajor,
		P.palma
	],
	'orient-from-palma': [P.palma, P.bunyola, P.collHonor, P.orient, P.collOrient, P.alaro, P.palma],
	'sa-creu-from-palma': [
		P.palma,
		P.saCreuFoot,
		P.saCreuHairpin,
		P.collSaCreu,
		P.collTords,
		P.establiments,
		P.palma
	],
	'galilea-from-palma': [
		P.palma,
		P.saCreuFoot,
		P.saCreuHairpin,
		P.collSaCreu,
		P.calvia,
		P.esCapdella,
		P.galilea,
		P.palma
	],
	'sant-salvador-from-felanitx': [P.felanitx, P.santSalvador, P.portocolom, P.felanitx],
	'south-coast-from-palma': [
		P.palma,
		P.llucmajor,
		P.campos,
		P.capSalines,
		P.campos,
		P.llucmajor,
		P.palma
	],
	'south-coast-from-felanitx': [P.felanitx, P.santanyi, P.capSalines, P.campos, P.felanitx],
	'llevant-from-arta': [P.arta, P.capdepera, P.collVidriers, P.sonServera, P.arta],
	'llevant-from-felanitx': [P.felanitx, P.portocolom, P.portoCristo, P.manacor, P.felanitx]
};

/** Foot → summit. */
const CLIMB_WAYPOINTS: Record<string, LngLat[]> = {
	'sa-calobra': [P.saCalobra, P.collDelsReis],
	'puig-major': [P.soller, P.puigMajorTunnel],
	'coll-de-soller': [P.soller, P.collDeSoller],
	'cap-de-formentor': [P.portPollenca, P.mirador],
	'coll-de-sa-batalla': [P.caimari, P.collSaBatalla],
	'coll-d-orient': [P.alaro, P.collOrient],
	'coll-d-honor': [P.bunyola, P.collHonor],
	'coll-de-sa-creu': [P.saCreuFoot, P.saCreuHairpin, P.collSaCreu],
	'coll-des-tords': [P.establiments, P.collTords],
	valldemossa: [P.esgleieta, P.valldemossa],
	'sant-salvador': [P.felanitx, P.santSalvador],
	cura: [P.randaVillage, P.santuariCura]
};

const EXCLUDED_HIGHWAYS = new Set(['motorway', 'motorway_link', 'footway']);
/** Unpaved ways: a short mis-tagged stretch on a sanctuary road is tolerated, a real track is not. */
const UNPAVED_HIGHWAYS = new Set(['path', 'track']);
const MAX_UNPAVED_M = 150;
/** Mountain-road tunnels are short; the Sóller tunnel (banned for bikes) is about 3 km. */
const MAX_TUNNEL_M = 1000;

type Routed = {
	coordinates: LngLat[];
	elevations: number[];
	/** OSM `highway` values along the route. */
	highways: Set<string>;
	/** Metres on `path`/`track` ways. */
	unpavedM: number;
	/** Length of the longest run of stretches tagged `tunnel=yes`, in metres. */
	longestTunnelM: number;
};

async function fetchRoute(url: string): Promise<Response> {
	// BRouter's public server sometimes cancels a job when another request takes priority.
	for (const delay of [1500, 4000, 10000, 20000]) {
		await Bun.sleep(delay);
		const response = await fetch(url, {
			headers: { 'User-Agent': 'mallorcacyclingroads.cc route builder' }
		});
		if (response.ok) return response;
		const reason = await response.text();
		if (!reason.includes('thread-priority-watchdog')) {
			throw new Error(`BRouter ${response.status}: ${reason}`);
		}
	}
	throw new Error('BRouter is busy. Retry later.');
}

async function brouter(points: LngLat[]): Promise<Routed> {
	const url = `${BROUTER}?lonlats=${points.map((p) => p.join(',')).join('|')}&profile=fastbike&alternativeidx=0&format=geojson`;
	const res = await fetchRoute(url);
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
function roadsUsed([header, ...rows]: string[][]): Pick<
	Routed,
	'highways' | 'longestTunnelM' | 'unpavedM'
> {
	const tagsCol = header?.indexOf('WayTags') ?? -1;
	const distCol = header?.indexOf('Distance') ?? -1;
	const highways = new Set<string>();
	let longestTunnelM = 0;
	let tunnelM = 0;
	let unpavedM = 0;
	for (const row of rows) {
		const tags = Object.fromEntries(
			(row[tagsCol] ?? '').split(' ').map((kv) => kv.split('=') as [string, string])
		);
		if (tags.highway) highways.add(tags.highway);
		if (UNPAVED_HIGHWAYS.has(tags.highway)) unpavedM += Number(row[distCol] ?? 0);
		tunnelM = tags.tunnel === 'yes' ? tunnelM + Number(row[distCol] ?? 0) : 0;
		longestTunnelM = Math.max(longestTunnelM, tunnelM);
	}
	return { highways, longestTunnelM, unpavedM };
}

function guard(slug: string, routed: Routed): void {
	const problems: string[] = [];
	if (routed.elevations.some((e) => !Number.isFinite(e))) problems.push('missing heights');
	if (!routed.coordinates.every(inArea)) problems.push('leaves Mallorca');
	for (const h of routed.highways) if (EXCLUDED_HIGHWAYS.has(h)) problems.push(`uses a ${h}`);
	if (routed.longestTunnelM >= MAX_TUNNEL_M)
		problems.push(`goes through a ${Math.round(routed.longestTunnelM)} m tunnel`);
	if (routed.unpavedM > MAX_UNPAVED_M)
		problems.push(`${Math.round(routed.unpavedM)} m on paths or tracks`);
	if (routed.unpavedM)
		console.warn(slug, `has ${Math.round(routed.unpavedM)} m of path/track: check it`);
	if (problems.length) throw new Error(`${slug}: ${problems.join(', ')}`);
}

/** Simplified to 3 m to retain the hairpins; heights rounded to 1 m, positions to ~1 m. */
function compact(routed: Routed): { coordinates: LngLat[]; elevations: number[] } {
	const kept = simplifyIndices(routed.coordinates, 3);
	return {
		coordinates: kept.map(
			(i) => routed.coordinates[i].map((n) => Math.round(n * 1e5) / 1e5) as LngLat
		),
		elevations: kept.map((i) => Math.round(routed.elevations[i]))
	};
}

const only = new Set(process.argv.slice(2));
await mkdir(OUT, { recursive: true });
const metaUrl = new URL('meta.json', OUT);
const meta = only.size ? await Bun.file(metaUrl).json() : {};
const output = new Map<string, string>();

for (const def of [...FAMOUS_ROUTE_DEFS, ...CLIMB_DEFS]) {
	const isClimb = 'name' in def;
	const id = isClimb ? `climb-${def.slug}` : def.slug;
	if (only.size && !only.has(id)) continue;
	const waypoints = isClimb ? CLIMB_WAYPOINTS : ROUTE_WAYPOINTS;
	const routed = await brouter(waypoints[def.slug]);
	guard(id, routed);
	const track = compact(routed);
	const stats = trackStats(track, isClimb);
	meta[id] = stats;
	output.set(id, asGpx(def, track));
	console.log(
		id,
		`${(stats.distanceM / 1000).toFixed(1)} km, +${stats.gainM} m, top ${stats.maxM} m`
	);
}

// Validate the full selection before replacing any of the checked-in GPX files.
for (const [id, gpx] of output) await writeFile(new URL(`${id}.gpx`, OUT), gpx);
await writeFile(metaUrl, JSON.stringify(meta, null, '\t') + '\n');
