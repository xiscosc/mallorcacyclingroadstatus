import type { PostHog } from 'posthog-js';

/**
 * Anonymous usage analytics, sent to PostHog (EU) through our own `/rlx` proxy so ad
 * blockers don't drop them. Cookieless: nothing is stored in the browser, and no route,
 * file name, Strava id or IP is ever sent. Off entirely until `POSTHOG_KEY` is set.
 *
 * Every property value comes from the fixed lists below, shared with the server
 * (`$lib/server/analytics.ts`), so nothing free-form ends up in PostHog.
 */

/** Same-origin proxy to PostHog EU (`src/routes/rlx/[...path]/+server.ts`). A dull name on purpose. */
export const ANALYTICS_PROXY_PATH = '/rlx';

export const PARTNERS = ['catalina', 'mallorcaruns'] as const;
export const PLACEMENTS = ['sidebar', 'race_tooltip', 'race_banner'] as const;
export const ROUTE_SOURCES = ['gpx', 'komoot', 'strava', 'share'] as const;
export const FAILURES = [
	'outside_area',
	'bad_file',
	'bad_url',
	'fetch_failed',
	'captcha',
	'expired_share',
	'other'
] as const;
export const STRAVA_OUTCOMES = ['ok', 'denied', 'failed'] as const;

export type Partner = (typeof PARTNERS)[number];
export type Placement = (typeof PLACEMENTS)[number];
export type RouteSource = (typeof ROUTE_SOURCES)[number];
export type Failure = (typeof FAILURES)[number];
export type StravaOutcome = (typeof STRAVA_OUTCOMES)[number];

export type ClientEvent =
	| {
			event: 'route_checked';
			source: RouteSource;
			outcome: 'clear' | 'blocked';
			affected_count: number;
	  }
	| { event: 'route_checked'; source: RouteSource; outcome: 'error'; failure: Failure }
	| { event: 'ride_date_picked'; source: RouteSource };

export function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
	return typeof value === 'string' && (list as readonly string[]).includes(value);
}

/** Mallorca Runs race slugs, as in `mallorcaruns.com/races/<slug>/`. */
export const RACE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Same-origin link that records a partner click (`src/routes/go/[...path]/+server.ts`)
 * and redirects to the partner's home page.
 */
export function partnerHref(partner: Partner, placement: Placement): string {
	return `/go/${partner}?from=${placement}`;
}

/**
 * The same for a race page on Mallorca Runs (`url` as stored on the incident). Falls back to
 * the URL itself when it isn't a race page we can rebuild, so the rider still lands there.
 */
export function raceHref(url: string, placement: Placement): string {
	const slug = raceSlug(url);
	return slug ? `/go/mallorcaruns/race/${slug}?from=${placement}` : url;
}

function raceSlug(url: string): string | undefined {
	try {
		const slug = new URL(url).pathname.match(/^\/races\/([^/]+)\/?$/)?.[1];
		return slug && RACE_SLUG.test(slug) ? slug : undefined;
	} catch {
		return undefined;
	}
}

let client: PostHog | undefined;
/** Events sent before the SDK finished loading, flushed once it has. */
const queue: ClientEvent[] = [];

/** Loads PostHog once, in the browser, only when a key is configured. */
export async function initAnalytics(opts: {
	key: string | null;
	locale: string;
	country: string | null;
}): Promise<void> {
	if (client || !opts.key || typeof window === 'undefined') return;
	const { default: posthog } = await import('posthog-js');
	posthog.init(opts.key, {
		api_host: ANALYTICS_PROXY_PATH,
		ui_host: 'https://eu.posthog.com',
		cookieless_mode: 'always',
		person_profiles: 'never',
		persistence: 'memory',
		autocapture: false,
		capture_pageview: 'history_change',
		capture_heatmaps: false,
		capture_dead_clicks: false,
		capture_exceptions: false,
		disable_session_recording: true,
		disable_surveys: true,
		disable_web_experiments: true,
		advanced_disable_flags: true
	});
	posthog.register({ locale: opts.locale, cf_country: opts.country ?? undefined });
	client = posthog;
	for (const e of queue.splice(0)) send(e);
}

export function track(e: ClientEvent): void {
	if (typeof window === 'undefined') return;
	if (client) send(e);
	else if (queue.length < 20) queue.push(e);
}

function send({ event, ...props }: ClientEvent): void {
	client?.capture(event, props);
}
