import { readIncidents } from '$lib/server/incidents-store';
import { STRAVA_ATHLETE_ID_COOKIE, STRAVA_TOKEN_COOKIE } from '$lib/server/strava-oauth';
import { forecastSpots } from '$lib/server/weather';
import { rankRegions } from '$lib/server/where-to-ride';
import { todayIso } from '$lib/weather';
import { TODAY_SPOTS } from '$lib/weather-spots';
import type { RequestEvent } from '@sveltejs/kit';

/** The landing page's data, shared by `/` and `/share/[id]`. */
export async function loadHome({
	platform,
	cookies,
	fetch
}: Pick<RequestEvent, 'platform' | 'cookies' | 'fetch'>) {
	const incidents = await readIncidents(platform?.env.INCIDENTS, platform?.caches.default);

	let stravaToken = cookies.get(STRAVA_TOKEN_COOKIE) ?? null;
	const stravaAthleteId = cookies.get(STRAVA_ATHLETE_ID_COOKIE) ?? null;
	// A token without an athlete id is unusable (we can't list routes), so
	// drop it and force a fresh OAuth dance.
	if (stravaToken && !stravaAthleteId) {
		cookies.delete(STRAVA_TOKEN_COOKIE, { path: '/' });
		stravaToken = null;
	}

	const ctx = { fetch, cache: platform?.caches.default };
	return {
		...incidents,
		// Not awaited: SvelteKit streams them, so the page doesn't wait on MET Norway.
		todayWeather: forecastSpots(TODAY_SPOTS, todayIso(), ctx),
		todayPick: rankRegions(incidents.incidents, todayIso(), ctx).then(
			(regions) => regions.find((r) => r.summary && !r.blocked)?.regionId ?? null,
			() => null
		),
		turnstileSiteKey: platform?.env.TURNSTILE_SITE_KEY ?? '',
		stravaToken,
		stravaAthleteId
	};
}
