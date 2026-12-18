/**
 * Places we forecast for: the homepage's "today" card and one spot per cycling region (a town
 * the region's description names). Town names are proper nouns and stay untranslated.
 */
export type WeatherSpot = { id: string; name: string; lat: number; lon: number };

const spot = (id: string, name: string, lat: number, lon: number): WeatherSpot => ({
	id,
	name,
	lat,
	lon
});

export const SPOTS = {
	palma: spot('palma', 'Palma', 39.5696, 2.6502),
	pollenca: spot('pollenca', 'Pollença', 39.8833, 3.0156),
	alcudia: spot('alcudia', 'Alcúdia', 39.8522, 3.1148),
	soller: spot('soller', 'Sóller', 39.7667, 2.715),
	portPollenca: spot('port-pollenca', 'Port de Pollença', 39.9056, 3.0847),
	lluc: spot('lluc', 'Lluc', 39.8222, 2.8853),
	arta: spot('arta', 'Artà', 39.6936, 3.35),
	santanyi: spot('santanyi', 'Santanyí', 39.3542, 3.1283),
	valldemossa: spot('valldemossa', 'Valldemossa', 39.7106, 2.6225),
	alaro: spot('alaro', 'Alaró', 39.7044, 2.7917),
	canPicafort: spot('can-picafort', 'Can Picafort', 39.7656, 3.1544),
	sineu: spot('sineu', 'Sineu', 39.6425, 3.0108),
	felanitx: spot('felanitx', 'Felanitx', 39.4697, 3.1478),
	llucmajor: spot('llucmajor', 'Llucmajor', 39.4903, 2.8908)
};

/** The homepage card, west to east-ish. */
export const TODAY_SPOTS: WeatherSpot[] = [
	SPOTS.palma,
	SPOTS.soller,
	SPOTS.lluc,
	SPOTS.portPollenca,
	SPOTS.arta,
	SPOTS.santanyi
];

/** One spot per `CyclingRoadRegion.id`. */
export const REGION_SPOT: Record<string, WeatherSpot> = {
	'tramuntana-core': SPOTS.lluc,
	'tramuntana-south-west': SPOTS.valldemossa,
	'tramuntana-raiguer': SPOTS.alaro,
	'formentor-north': SPOTS.portPollenca,
	'north-coast-feeders': SPOTS.canPicafort,
	'pla-central': SPOTS.sineu,
	llevant: SPOTS.arta,
	'migjorn-southeast': SPOTS.felanitx,
	'south-migjorn': SPOTS.llucmajor
};
