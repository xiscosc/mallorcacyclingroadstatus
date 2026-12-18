import { CLIMBS, FAMOUS_ROUTES } from '$lib/famous-routes';
import { regionById } from '$lib/regions';
import { contentContext } from '$lib/server/content';
import { roadsStatus } from '$lib/server/status';
import { forecastDays } from '$lib/server/weather';
import { todayIso } from '$lib/weather';
import { REGION_SPOT } from '$lib/weather-spots';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const region = regionById(event.params.id);
	if (!region) error(404, 'Not found');
	const { snapshot, ctx } = await contentContext(event);
	const spot = REGION_SPOT[region.id];
	return {
		regionId: region.id,
		roads: region.roads,
		status: roadsStatus(snapshot.incidents, region.roads, todayIso()),
		notes: snapshot.notes,
		generatedAt: snapshot.generatedAt,
		spotName: spot.name,
		days: await forecastDays(spot, 7, ctx),
		routes: FAMOUS_ROUTES.filter((r) => r.regions.includes(region.id)).map((r) => r.slug),
		climbs: CLIMBS.filter((c) => c.region === region.id).map((c) => c.slug)
	};
};
