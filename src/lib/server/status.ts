import { isBusOnlyClosure } from '$lib/cycling-roads';
import { findAffectedIncidents, parseGpxDocument } from '$lib/gpx';
import { isActiveOn, type Incident, type IncidentNote } from '$lib/incidents';
import { densify, DENSIFY_M } from '$lib/share';
import { DateTime } from 'luxon';
import { loadCatalogGpx } from '$lib/famous-routes';
import { DOMParser } from '@xmldom/xmldom';
import { eventIncidents, type RaceEvent } from '$lib/events';

/** Incidents still to come within this many days are listed as "coming up". */
const UPCOMING_DAYS = 14;

export type Status = {
	/** Riders can't pass: a closure or restricted access, not counting bus-only closures. */
	blocked: boolean;
	today: Incident[];
	upcoming: Incident[];
};

/** What a list entry shows: today's incident count and whether riders are blocked. */
export const brief = (status: Status) => ({
	today: status.today.length,
	blocked: status.blocked
});

function split(incidents: Incident[], date: string, days = UPCOMING_DAYS): Status {
	const day = DateTime.fromISO(date, { zone: 'Europe/Madrid' });
	const horizon = day.plus({ days }).endOf('day').toJSDate();
	const today = incidents.filter((i) => isActiveOn(i, date));
	const upcoming = incidents.filter(
		(i) =>
			!today.includes(i) &&
			(!i.startDate || i.startDate <= horizon) &&
			(!i.endDate || i.endDate >= day.toJSDate())
	);
	const byStart = (a: Incident, b: Incident) =>
		(a.startDate?.getTime() ?? 0) - (b.startDate?.getTime() ?? 0);
	return {
		blocked: today.some((i) => !isBusOnlyClosure(i) && (i.isClosed || i.isRestricted)),
		today: today.sort(byStart),
		upcoming: upcoming.sort(byStart)
	};
}

/** Incidents on any of `roads` (by road number), today and in the coming two weeks. */
export function roadsStatus(incidents: Incident[], roads: readonly string[], date: string): Status {
	const set = new Set(roads);
	return split(
		incidents.filter((i) => set.has(i.roadName)),
		date
	);
}

/** Incidents a route's geometry crosses, today and in the coming two weeks. */
export async function routeStatus(
	incidents: Incident[],
	id: string,
	date: string
): Promise<Status> {
	if (!incidents.length) return split([], date);
	const xml = await loadCatalogGpx(id);
	const track = parseGpxDocument(new DOMParser().parseFromString(xml, 'application/xml'));
	const hits = await findAffectedIncidents(densify(track, DENSIFY_M), incidents);
	return split(hits, date);
}

/** An event's closures today and every one already published after it: events are announced weeks ahead. */
export function eventStatus(
	event: RaceEvent,
	incidents: Incident[],
	notes: Record<string, IncidentNote>,
	date: string
): Status {
	return split(eventIncidents(event, incidents, notes), date, 366);
}
