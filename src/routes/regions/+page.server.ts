import { CYCLING_ROAD_REGIONS } from '$lib/cycling-roads';
import { contentContext } from '$lib/server/content';
import { roadsStatus } from '$lib/server/status';
import { todayIso } from '$lib/weather';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const { snapshot } = await contentContext(event);
	const date = todayIso();
	return {
		generatedAt: snapshot.generatedAt,
		regions: CYCLING_ROAD_REGIONS.map((region) => {
			const status = roadsStatus(snapshot.incidents, region.roads, date);
			return {
				id: region.id,
				roads: region.roads.length,
				today: status.today.length,
				blocked: status.blocked
			};
		})
	};
};
