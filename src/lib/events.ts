import { hasEnded, type Incident, type IncidentNote } from '$lib/incidents';
import { m } from '$lib/paraglide/messages';
import { DateTime } from 'luxon';

/**
 * Recurring events that close Mallorca's roads, each with a page at `/events/<slug>` that
 * keeps its URL from one edition to the next. Their closures come from the Consell feed,
 * matched by the note's event name or text (see {@link eventIncidents}).
 */
export type RaceEvent = {
	slug: string;
	name: string;
	kind: 'sportive' | 'pro_race' | 'triathlon';
	/** Tested against a note's `eventName` and raw text together. */
	match: RegExp;
	website: string;
	/** Month it is usually held (1–12), shown when the next date isn't known. */
	month: number;
	/** Next edition (`yyyy-MM-dd`, first day), only once published. Check the source when it passes. */
	next?: { start: string; end?: string };
};

export const RACE_EVENTS: readonly RaceEvent[] = [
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
];

export const raceEvent = (slug: string) => RACE_EVENTS.find((e) => e.slug === slug);

/** A few sourced lines on each event; keep them to what the organiser states. */
export const EVENT_ABOUT: Record<string, () => string> = {
	'mallorca-312': m.event_about_mallorca_312,
	'challenge-ciclista-mallorca': m.event_about_challenge_ciclista_mallorca,
	'ironman-70-3-alcudia': m.event_about_ironman_70_3_alcudia
};

export const EVENT_KIND: Record<RaceEvent['kind'], () => string> = {
	sportive: m.event_kind_sportive,
	pro_race: m.event_kind_pro_race,
	triathlon: m.event_kind_triathlon
};

const noteText = (note: IncidentNote | undefined) =>
	note ? [note.eventName, note.text].filter(Boolean).join('\n') : '';

/** Incidents not yet over whose note names `event`. */
export function eventIncidents(
	event: RaceEvent,
	incidents: Incident[],
	notes: Record<string, IncidentNote>
): Incident[] {
	return incidents.filter(
		(i) => i.noteId && !hasEnded(i) && event.match.test(noteText(notes[i.noteId]))
	);
}

/** Named events in the feed that no catalogue entry matches, with their incidents. */
export function otherEvents(incidents: Incident[], notes: Record<string, IncidentNote>) {
	const byName = new Map<string, Incident[]>();
	for (const i of incidents) {
		const note = i.noteId ? notes[i.noteId] : undefined;
		const name = note?.eventName?.trim();
		if (!name || hasEnded(i)) continue;
		if (RACE_EVENTS.some((e) => e.match.test(noteText(note)))) continue;
		byName.set(name, [...(byName.get(name) ?? []), i]);
	}
	return [...byName].map(([name, list]) => ({ name, incidents: list }));
}

const ZONE = 'Europe/Madrid';

/** The next edition's first day, while it's still ahead (or today). */
export function nextStart(event: RaceEvent, today = DateTime.now().setZone(ZONE)) {
	if (!event.next) return null;
	const start = DateTime.fromISO(event.next.start, { zone: ZONE });
	return start >= today.startOf('day') ? start : null;
}

/** Year of the coming edition: its date when known, else the next time its usual month comes round. */
export function eventYear(event: RaceEvent, today = DateTime.now().setZone(ZONE)) {
	const start = nextStart(event, today);
	if (start) return start.year;
	return today.month > event.month ? today.year + 1 : today.year;
}

/** "Next edition: 24 April 2027" (or a range), else the month it's usually held, in `locale`. */
export function eventWhen(event: RaceEvent, locale: string) {
	const start = nextStart(event);
	if (start) {
		const format = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: ZONE });
		const end = event.next?.end ? DateTime.fromISO(event.next.end, { zone: ZONE }) : null;
		const date = end
			? format.formatRange(start.toJSDate(), end.toJSDate())
			: format.format(start.toJSDate());
		return m.event_next_date({ date });
	}
	const month = DateTime.fromObject({ month: event.month }).setLocale(locale).toFormat('LLLL');
	return m.event_usual_month({ month });
}
