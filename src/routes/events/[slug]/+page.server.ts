import { raceEvent } from '$lib/events';
import { contentContext } from '$lib/server/content';
import { eventStatus } from '$lib/server/status';
import { todayIso } from '$lib/weather';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const def = raceEvent(event.params.slug);
	if (!def) error(404, 'Not found');
	const { snapshot } = await contentContext(event);
	const status = eventStatus(def, snapshot.incidents, snapshot.notes, todayIso());
	return {
		slug: def.slug,
		status,
		notes: snapshot.notes,
		generatedAt: snapshot.generatedAt
	};
};
