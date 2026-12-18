import { CLIMBS } from '$lib/famous-routes';
import { contentContext } from '$lib/server/content';
import { roadsStatus } from '$lib/server/status';
import { todayIso } from '$lib/weather';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const { snapshot } = await contentContext(event);
	const date = todayIso();
	return {
		climbs: CLIMBS.map((c) => {
			const status = roadsStatus(snapshot.incidents, c.roads, date);
			return { slug: c.slug, today: status.today.length, blocked: status.blocked };
		})
	};
};
