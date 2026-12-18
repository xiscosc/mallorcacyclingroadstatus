import {
	PARTNERS,
	PLACEMENTS,
	RACE_SLUG,
	STRAVA_OUTCOMES,
	isOneOf,
	type Partner,
	type Placement,
	type StravaOutcome
} from '$lib/analytics';

const CAPTURE_URL = 'https://eu.i.posthog.com/i/v0/e/';

export type ServerEvent =
	| { event: 'partner_click'; partner: Partner; placement?: Placement; race?: string }
	| { event: 'strava_connected'; outcome: StravaOutcome };

/** The country Cloudflare resolved for the visitor; the IP itself never leaves the worker. */
export function visitorCountry(platform: App.Platform | undefined): string | null {
	const country = platform?.cf?.country;
	return typeof country === 'string' && /^[A-Z]{2}$/.test(country) ? country : null;
}

/**
 * Sends one anonymous event to PostHog from the worker, after the response (`waitUntil`).
 * No person profile and a throwaway id, so it counts the action, never the visitor. Does
 * nothing without `POSTHOG_KEY`, drops anything outside the fixed lists, and never throws.
 */
export function captureServer(platform: App.Platform | undefined, e: ServerEvent): void {
	const key = platform?.env.POSTHOG_KEY;
	if (!key || !isValid(e)) return;
	const { event, ...props } = e;
	const body = JSON.stringify({
		api_key: key,
		event,
		distinct_id: crypto.randomUUID(),
		properties: {
			...props,
			cf_country: visitorCountry(platform) ?? undefined,
			$process_person_profile: false,
			$lib: 'mallorcacyclingroads-worker'
		}
	});
	const send = fetch(CAPTURE_URL, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body
	})
		.then((res) => {
			if (!res.ok) console.error(`analytics: ${event} rejected with ${res.status}`);
		})
		.catch((err) => console.error(`analytics: ${event} failed:`, err));
	if (platform?.context) platform.context.waitUntil(send);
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
