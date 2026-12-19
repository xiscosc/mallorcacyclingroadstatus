import { resolve } from '$app/paths';
import { FAMOUS_ROUTES } from '$lib/famous-routes';
import { m } from '$lib/paraglide/messages';
import Compass from '@lucide/svelte/icons/compass';
import MapIcon from '@lucide/svelte/icons/map';
import Route from '@lucide/svelte/icons/route';
import Mountain from '@lucide/svelte/icons/mountain';
import Flag from '@lucide/svelte/icons/flag';

/** The content pages, in nav order: the header menu and the content pages' sidebar. */
export const EXPLORE_LINKS = [
	{ href: resolve('/where-to-ride'), label: m.nav_where_to_ride, icon: Compass },
	{ href: resolve('/regions'), label: m.nav_regions, icon: MapIcon },
	...(FAMOUS_ROUTES.length ? [{ href: resolve('/routes'), label: m.nav_routes, icon: Route }] : []),
	{ href: resolve('/climbs'), label: m.nav_climbs, icon: Mountain },
	{ href: resolve('/events'), label: m.nav_events, icon: Flag }
];
