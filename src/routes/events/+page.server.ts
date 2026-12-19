import { otherEvents, RACE_EVENTS } from '$lib/events';
import { contentContext } from '$lib/server/content';
import { eventStatus } from '$lib/server/status';
import { todayIso } from '$lib/weather';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const { snapshot } = await contentContext(event);
	const date = todayIso();
	return {
		generatedAt: snapshot.generatedAt,
		notes: snapshot.notes,
		events: RACE_EVENTS.map((e) => {
			const status = eventStatus(e, snapshot.incidents, snapshot.notes, date);
			return { slug: e.slug, today: status.today.length, upcoming: status.upcoming.length };
		}),
		others: otherEvents(snapshot.incidents, snapshot.notes)
	};
};
