import { m } from '$lib/paraglide/messages';
import { editionDates, usualMonth, type EventSlug, type RaceEvent } from './catalog';

export * from './catalog';

/** A few sourced lines on each event; keep them to what the organiser states. */
const EVENT_ABOUT: Record<EventSlug, () => string> = {
	'mallorca-312': m.event_about_mallorca_312,
	'challenge-ciclista-mallorca': m.event_about_challenge_ciclista_mallorca,
	'ironman-70-3-alcudia': m.event_about_ironman_70_3_alcudia
};

const EVENT_KIND: Record<RaceEvent['kind'], () => string> = {
	sportive: m.event_kind_sportive,
	pro_race: m.event_kind_pro_race,
	triathlon: m.event_kind_triathlon
};

export const eventAbout = (event: RaceEvent) => EVENT_ABOUT[event.slug as EventSlug]();

export const eventKind = (event: RaceEvent) => EVENT_KIND[event.kind]();

/** "Next edition: 24 April 2027", or the month it's usually held, in `locale`. */
export function eventWhen(event: RaceEvent, locale: string) {
	const date = editionDates(event, locale);
	return date
		? m.event_next_date({ date })
		: m.event_usual_month({ month: usualMonth(event, locale) });
}
