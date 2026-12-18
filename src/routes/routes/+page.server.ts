import { FAMOUS_ROUTES, loadGeometry } from '$lib/famous-routes';
import { contentContext } from '$lib/server/content';
import { brief, routeStatus } from '$lib/server/status';
import { todayIso } from '$lib/weather';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	// Nothing to list until the route data is built (`scripts/build-famous-routes.ts`).
	if (!FAMOUS_ROUTES.length) error(404, 'Not found');
	const { snapshot } = await contentContext(event);
	const date = todayIso();
	return {
		routes: await Promise.all(
			FAMOUS_ROUTES.map(async (r) => {
				const geometry = await loadGeometry(r.slug);
				const status = geometry && (await routeStatus(snapshot.incidents, geometry, date));
				return { slug: r.slug, ...(status ? brief(status) : { today: 0, blocked: false }) };
			})
		)
	};
};
