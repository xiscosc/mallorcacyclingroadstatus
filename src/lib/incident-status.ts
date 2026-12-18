import { isBusOnlyClosure } from '$lib/cycling-roads';
import type { Incident } from '$lib/incidents';
import { m } from '$lib/paraglide/messages';
import CircleMinus from '@lucide/svelte/icons/circle-minus';
import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
import Lock from '@lucide/svelte/icons/lock';
import Bus from '@lucide/svelte/icons/bus';

/** The four incident states, keyed by colour on the map, its legend and the altitude chart. */
export const STATUSES = {
	closed: {
		color: '#bf342b',
		icon: CircleMinus,
		label: m.legend_road_closed,
		description: m.tooltip_closed
	},
	restricted: {
		color: '#7843ba',
		icon: Lock,
		label: m.legend_road_restricted,
		description: m.tooltip_restricted
	},
	cuts: {
		color: '#b65309',
		icon: TriangleAlert,
		label: m.legend_road_cuts,
		description: m.tooltip_traffic_cuts
	},
	bus: {
		color: '#23754c',
		icon: Bus,
		label: m.legend_road_bus_only,
		description: m.tooltip_bus_only
	}
};

export type IncidentStatus = (typeof STATUSES)[keyof typeof STATUSES];

export function statusFor(incident: Incident): IncidentStatus {
	if (isBusOnlyClosure(incident)) return STATUSES.bus;
	if (incident.isClosed) return STATUSES.closed;
	if (incident.isRestricted) return STATUSES.restricted;
	return STATUSES.cuts;
}
