import { resolve } from '$app/paths';
import type { RouteId } from '$app/types';
import { localizedPath } from '$lib/seo';

/** Resolve page routes in the current request's locale. Assets and API paths stay unprefixed. */
export function pageHref(...args: Parameters<typeof resolve<RouteId>>): string {
	return localizedPath(resolve<RouteId>(...args));
}
