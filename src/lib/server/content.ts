import { readIncidents } from '$lib/server/incidents-store';
import type { RequestEvent } from '@sveltejs/kit';

/** What every content page reads: the incidents snapshot and what it needs to fetch weather. */
export async function contentContext({
	platform,
	fetch
}: Pick<RequestEvent, 'platform' | 'fetch'>) {
	const snapshot = await readIncidents(platform?.env.INCIDENTS, platform?.caches.default);
	return { snapshot, ctx: { fetch, cache: platform?.caches.default } };
}
