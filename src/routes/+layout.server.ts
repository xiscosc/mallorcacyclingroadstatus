import { requestTarget, visitorCountry } from '$lib/server/analytics';
import type { LayoutServerLoad } from './$types';

/** Analytics settings for every page; `posthogKey` is null (analytics off) until configured. */
export const load: LayoutServerLoad = ({ platform, locals }) => ({
	posthogKey: requestTarget({ platform, locals })?.key || null,
	country: visitorCountry(platform)
});
