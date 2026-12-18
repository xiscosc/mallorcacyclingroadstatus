import { contentContext } from '$lib/server/content';
import { rankRegions, rankRoutes } from '$lib/server/where-to-ride';
import { todayIso, ZONE } from '$lib/weather';
import { DateTime } from 'luxon';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const today = todayIso();
	const tomorrow = DateTime.fromISO(today, { zone: ZONE }).plus({ days: 1 }).toISODate()!;
	const date = event.url.searchParams.get('day') === 'tomorrow' ? tomorrow : today;
	const { snapshot, ctx } = await contentContext(event);
	const regions = await rankRegions(snapshot.incidents, date, ctx);
	const routes = await rankRoutes(snapshot.incidents, date, regions);
	event.setHeaders({ 'Cache-Control': 'public, s-maxage=900' });
	return { date, isTomorrow: date === tomorrow, regions, routes };
};
