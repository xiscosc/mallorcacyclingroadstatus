import { famousRoute } from '$lib/famous-routes';
import { contentContext } from '$lib/server/content';
import { routeStatus } from '$lib/server/status';
import { forecastDays } from '$lib/server/weather';
import { todayIso } from '$lib/weather';
import { SPOTS } from '$lib/weather-spots';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const route = famousRoute(event.params.slug);
	if (!route) error(404, 'Not found');
	const { snapshot, ctx } = await contentContext(event);
	const spot = SPOTS[route.start];
	return {
		slug: route.slug,
		status: await routeStatus(snapshot.incidents, route.id, todayIso()),
		incidents: snapshot.incidents,
		notes: snapshot.notes,
		generatedAt: snapshot.generatedAt,
		spotName: spot.name,
		days: await forecastDays(spot, ctx)
	};
};
