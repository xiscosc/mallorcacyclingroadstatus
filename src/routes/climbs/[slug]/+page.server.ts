import { climb, FAMOUS_ROUTES } from '$lib/famous-routes';
import { contentContext } from '$lib/server/content';
import { routeStatus } from '$lib/server/status';
import { forecastDays } from '$lib/server/weather';
import { todayIso } from '$lib/weather';
import { REGION_SPOT } from '$lib/weather-spots';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const def = climb(event.params.slug);
	if (!def) error(404, 'Not found');
	const { snapshot, ctx } = await contentContext(event);
	const spot = REGION_SPOT[def.region];
	return {
		slug: def.slug,
		status: await routeStatus(snapshot.incidents, def.id, todayIso()),
		incidents: snapshot.incidents,
		notes: snapshot.notes,
		generatedAt: snapshot.generatedAt,
		spotName: spot.name,
		days: await forecastDays(spot, ctx),
		// Famous routes that ride this climb's road.
		routes: FAMOUS_ROUTES.filter((r) => def.roads.some((road) => r.roads.includes(road))).map(
			(r) => r.slug
		)
	};
};
