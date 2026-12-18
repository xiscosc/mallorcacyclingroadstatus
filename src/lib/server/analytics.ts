import { POSTHOG_API_ORIGIN } from '$lib/analytics/config';
import {
	PARTNERS,
	PLACEMENTS,
	RACE_SLUG,
	STRAVA_OUTCOMES,
	isOneOf,
	type ServerEvent
} from '$lib/analytics/events';

const CAPTURE_URL = `${POSTHOG_API_ORIGIN}/i/v0/e/`;

/** The country Cloudflare resolved for the visitor; the IP itself never leaves the worker. */
export function visitorCountry(platform: App.Platform | undefined): string | null {
	const country = platform?.cf?.country;
	return typeof country === 'string' && /^[A-Z]{2}$/.test(country) ? country : null;
}

/**
 * Sends one anonymous event to PostHog after the response is sent (`waitUntil`). It counts
 * the action, not the visitor: a throwaway id and no person profile. Does nothing without
 * `POSTHOG_KEY`, drops events outside the fixed value lists, and never throws.
 */
export function captureServer(platform: App.Platform | undefined, e: ServerEvent): void {
	const key = platform?.env.POSTHOG_KEY;
	if (!key || !isValid(e)) return;
	platform.context.waitUntil(post(captureBody(key, e, visitorCountry(platform)), e.event));
}

function captureBody(key: string, { event, ...properties }: ServerEvent, country: string | null) {
	return JSON.stringify({
		api_key: key,
		event,
		distinct_id: crypto.randomUUID(),
		properties: {
			...properties,
			cf_country: country ?? undefined,
			$process_person_profile: false,
			$lib: 'mallorcacyclingroads-worker'
		}
	});
}

async function post(body: string, event: string): Promise<void> {
	try {
		const res = await fetch(CAPTURE_URL, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body
		});
		if (!res.ok) console.error(`analytics: ${event} rejected with ${res.status}`);
	} catch (err) {
		console.error(`analytics: ${event} failed:`, err);
	}
}

function isValid(e: ServerEvent): boolean {
	switch (e.event) {
		case 'partner_click':
			return (
				isOneOf(PARTNERS, e.partner) &&
				(e.placement === undefined || isOneOf(PLACEMENTS, e.placement)) &&
				(e.race === undefined || RACE_SLUG.test(e.race))
			);
		case 'strava_connected':
			return isOneOf(STRAVA_OUTCOMES, e.outcome);
	}
}
