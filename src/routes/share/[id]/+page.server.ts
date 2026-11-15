import { loadHome } from '$lib/server/home';
import { getShare } from '$lib/server/shares';
import type { PageServerLoad } from './$types';

// The page posts `?/komoot` and `?/share` relative to its own URL.
export { actions } from '../../+page.server';

export const load: PageServerLoad = async (event) => {
	const kv = event.platform?.env.SHARES;
	return {
		...(await loadHome(event)),
		shared: kv ? await getShare(kv, event.params.id) : null
	};
};
