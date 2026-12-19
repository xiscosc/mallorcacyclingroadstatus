/**
 * Recurring events that close Mallorca's roads, each with a page at `/events/<slug>` that
 * keeps its URL from one edition to the next. Their closures come from the Consell feed,
 * matched by the note's event name or text (see {@link eventIncidents}).
 *
 * Free of `$lib` and Paraglide imports so `bun test` can load it; labels live in `./index.ts`.
 */
import { hasEnded, type Incident, type IncidentNote } from '../incidents';
import { DateTime } from 'luxon';

const ZONE = 'Europe/Madrid';

export type RaceEvent = {
	slug: string;
	name: string;
	kind: 'sportive' | 'pro_race' | 'triathlon';
	/** Tested against a note's `eventName` and raw text together. */
	match: RegExp;
	website: string;
	/** Month it is usually held (1–12), shown when the next date isn't known. */
	month: number;
	/** Next edition (`yyyy-MM-dd`), only once published. Check the source when it passes. */
	next?: { start: string; end?: string };
};

export const RACE_EVENTS = [
	{
		slug: 'mallorca-312',
		name: 'Mallorca 312',
		kind: 'sportive',
		match: /mallorca\s*312/i,
		website: 'https://mallorca312.com/en/',
		month: 4,
		// mallorca312.com/en (checked 2026-12-19).
		next: { start: '2027-04-24' }
	},
	{
		slug: 'challenge-ciclista-mallorca',
		name: 'Challenge Ciclista Mallorca',
		kind: 'pro_race',
		match:
			/challenge (ciclista|mallorca femenina)|vuelta ciclista a mallorca|volta ciclista a mallorca|trofe[ou] (ses salines|calvi[aà]|serra de tramuntana|pollen[cç]a|andratx|palma|alc[uú]dia|llucmajor|mallorca fashion outlet)/i,
		website: 'https://vueltamallorca.com/challenge-mallorca/en/',
		month: 1,
		// Men's races; the women's run 23–25 January. vueltamallorca.com (checked 2026-12-19).
		next: { start: '2027-01-27', end: '2027-01-31' }
	},
	{
		slug: 'ironman-70-3-alcudia',
		name: 'IRONMAN 70.3 Alcúdia-Mallorca',
		kind: 'triathlon',
		match: /(ironman|70[.,]3)[^]*alc[uú]dia|alc[uú]dia[^]*(ironman|70[.,]3)/i,
		website: 'https://www.ironman.com/races/im703-mallorca',
		month: 5,
		// ironman.com/races/im703-mallorca (checked 2026-12-19).
		next: { start: '2027-05-08' }
	}
] as const satisfies readonly RaceEvent[];

export type EventSlug = (typeof RACE_EVENTS)[number]['slug'];

export const raceEvent = (slug: string): RaceEvent | undefined =>
	RACE_EVENTS.find((e) => e.slug === slug);

const madridToday = () => DateTime.now().setZone(ZONE);

/** What a note says about its event: the generated name plus the source's own text. */
const noteText = (note: IncidentNote | undefined) =>
	note ? [note.eventName, note.text].filter(Boolean).join('\n') : '';

const isCatalogued = (note: IncidentNote | undefined) =>
	RACE_EVENTS.some((event) => event.match.test(noteText(note)));

/** Incidents not yet over whose note names `event`. */
export function eventIncidents(
	event: RaceEvent,
	incidents: Incident[],
	notes: Record<string, IncidentNote>
): Incident[] {
	return incidents.filter(
		(incident) =>
			incident.noteId && !hasEnded(incident) && event.match.test(noteText(notes[incident.noteId]))
	);
}

/** Named events in the feed that no catalogue entry matches, with their incidents. */
export function otherEvents(incidents: Incident[], notes: Record<string, IncidentNote>) {
	const byName = new Map<string, Incident[]>();
	for (const incident of incidents) {
		const note = incident.noteId ? notes[incident.noteId] : undefined;
		const name = note?.eventName?.trim();
		if (!name || hasEnded(incident) || isCatalogued(note)) continue;
		byName.set(name, [...(byName.get(name) ?? []), incident]);
	}
	return [...byName].map(([name, list]) => ({ name, incidents: list }));
}

/** The next edition's first day, while it's still ahead (or today). */
export function nextStart(event: RaceEvent, today = madridToday()) {
	if (!event.next) return null;
	const start = DateTime.fromISO(event.next.start, { zone: ZONE });
	return start >= today.startOf('day') ? start : null;
}

/** Year of the coming edition: its date when known, else the next time its usual month comes round. */
export function eventYear(event: RaceEvent, today = madridToday()) {
	const start = nextStart(event, today);
	if (start) return start.year;
	return today.month > event.month ? today.year + 1 : today.year;
}

/** The coming edition's dates in `locale`, e.g. "24 April 2027" or "27–31 January 2027". */
export function editionDates(event: RaceEvent, locale: string, today = madridToday()) {
	const start = nextStart(event, today);
	if (!start) return null;
	const format = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: ZONE });
	if (!event.next?.end) return format.format(start.toJSDate());
	const end = DateTime.fromISO(event.next.end, { zone: ZONE });
	return format.formatRange(start.toJSDate(), end.toJSDate());
}

/** The month the event is usually held, spelled out in `locale`. */
export const usualMonth = (event: RaceEvent, locale: string) =>
	DateTime.fromObject({ month: event.month }).setLocale(locale).toFormat('LLLL');

/**
 * schema.org `SportsEvent` for the coming edition, or none while its date isn't published:
 * Google drops events without a start date.
 */
export function sportsEventJsonLd(event: RaceEvent, today = madridToday()) {
	const start = nextStart(event, today);
	if (!start || !event.next) return [];
	return [
		{
			'@type': 'SportsEvent',
			name: `${event.name} ${start.year}`,
			startDate: event.next.start,
			...(event.next.end ? { endDate: event.next.end } : {}),
			eventStatus: 'https://schema.org/EventScheduled',
			eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
			location: {
				'@type': 'Place',
				name: 'Mallorca',
				address: {
					'@type': 'PostalAddress',
					addressRegion: 'Balearic Islands',
					addressCountry: 'ES'
				}
			},
			url: event.website
		}
	];
}
