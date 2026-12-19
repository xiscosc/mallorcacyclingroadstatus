import { expect, test } from 'bun:test';
import { DateTime } from 'luxon';
import { IncidentType, type Incident, type IncidentNote } from '../src/lib/incidents';
import {
	editionDates,
	eventIncidents,
	eventYear,
	nextStart,
	otherEvents,
	raceEvent,
	RACE_EVENTS,
	sportsEventJsonLd
} from '../src/lib/events/catalog';

const event = (slug: string) => raceEvent(slug)!;
const madrid = (iso: string) => DateTime.fromISO(iso, { zone: 'Europe/Madrid' });

const incident = (
	id: string,
	noteId: string,
	endDate = new Date(Date.now() + 86_400_000)
): Incident => ({
	id,
	providerName: 'Test',
	roadName: `Ma-${id}`,
	endDate,
	isClosed: true,
	hasTrafficCuts: false,
	isRestricted: false,
	onlyClosedOnWeekDays: false,
	type: IncidentType.Sports,
	coordinates: [],
	noteId,
	meta: {}
});

test('each event matches its own names and none of the others', () => {
	const cases: [string, string | null][] = [
		['Mallorca 312', 'mallorca-312'],
		['MALLORCA312 cicloturista', 'mallorca-312'],
		['Challenge Ciclista Mallorca', 'challenge-ciclista-mallorca'],
		['Trofeo Ses Salines', 'challenge-ciclista-mallorca'],
		['Trofeu Llucmajor–Llucmajor', 'challenge-ciclista-mallorca'],
		['IRONMAN 70.3 Alcúdia-Mallorca', 'ironman-70-3-alcudia'],
		['Zafiro Ironman 70.3 Alcudia', 'ironman-70-3-alcudia'],
		['VI Rally 550 Challenge Mallorca', null],
		["Cursa de s'È 2026", null]
	];
	for (const [name, slug] of cases) {
		const matched = RACE_EVENTS.filter((e) => e.match.test(name)).map((e) => e.slug);
		expect(matched).toEqual(slug ? [slug] : []);
	}
});

test('eventIncidents keeps matching, unfinished incidents only', () => {
	const notes: Record<string, IncidentNote> = {
		race: { eventName: 'Mallorca 312', text: 'TALL' },
		run: { eventName: 'Cursa de Nadal' }
	};
	const incidents = [
		incident('1', 'race'),
		incident('2', 'race', new Date(Date.now() - 86_400_000)),
		incident('3', 'run')
	];
	expect(eventIncidents(event('mallorca-312'), incidents, notes).map((i) => i.id)).toEqual(['1']);
	expect(otherEvents(incidents, notes)).toEqual([
		{ name: 'Cursa de Nadal', incidents: [incidents[2]] }
	]);
});

test('the coming edition uses its published date until it passes', () => {
	const ironman = event('ironman-70-3-alcudia');
	const before = madrid('2026-12-19');
	expect(nextStart(ironman, before)?.toISODate()).toBe('2027-05-08');
	expect(eventYear(ironman, before)).toBe(2027);
	expect(sportsEventJsonLd(ironman, before)).toHaveLength(1);

	const after = madrid('2027-06-01');
	expect(nextStart(ironman, after)).toBeNull();
	expect(eventYear(ironman, after)).toBe(2028);
	expect(sportsEventJsonLd(ironman, after)).toEqual([]);
});

test('a multi-day edition is shown as one date range', () => {
	const range = editionDates(event('challenge-ciclista-mallorca'), 'en-GB', madrid('2026-12-19'));
	// ICU versions differ on the spaces around the dash.
	expect(range).toMatch(/^27\s*–\s*31 January 2027$/);
});
