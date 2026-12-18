import { visitorCountry } from '$lib/server/analytics';
import type { LayoutServerLoad } from './$types';

/** Analytics settings for every page; `posthogKey` is null (analytics off) until configured. */
export const load: LayoutServerLoad = ({ platform }) => ({
	posthogKey: platform?.env.POSTHOG_KEY || null,
	country: visitorCountry(platform)
});
