import { CYCLING_ROAD_REGIONS, type CyclingRoadRegion } from '$lib/cycling-roads';
import { m } from '$lib/paraglide/messages';

/** Translated names and blurbs per `CyclingRoadRegion.id`; keep in step with `cycling-roads.ts`. */
export const REGION_NAME: Record<string, () => string> = {
	'tramuntana-core': m.region_tramuntana_core,
	'tramuntana-south-west': m.region_tramuntana_south_west,
	'tramuntana-raiguer': m.region_tramuntana_raiguer,
	'formentor-north': m.region_formentor_north,
	'north-coast-feeders': m.region_north_coast,
	'pla-central': m.region_pla,
	llevant: m.region_llevant,
	'migjorn-southeast': m.region_migjorn,
	'south-migjorn': m.region_south
};

export const REGION_DESCRIPTION: Record<string, () => string> = {
	'tramuntana-core': m.region_tramuntana_core_description,
	'tramuntana-south-west': m.region_tramuntana_south_west_description,
	'tramuntana-raiguer': m.region_tramuntana_raiguer_description,
	'formentor-north': m.region_formentor_north_description,
	'north-coast-feeders': m.region_north_coast_description,
	'pla-central': m.region_pla_description,
	llevant: m.region_llevant_description,
	'migjorn-southeast': m.region_migjorn_description,
	'south-migjorn': m.region_south_description
};

export const regionName = (region: CyclingRoadRegion) => REGION_NAME[region.id]?.() ?? region.name;
export const regionDescription = (region: CyclingRoadRegion) =>
	REGION_DESCRIPTION[region.id]?.() ?? region.description;

export const regionById = (id: string) => CYCLING_ROAD_REGIONS.find((r) => r.id === id);
