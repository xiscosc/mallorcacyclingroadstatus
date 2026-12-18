/**
 * The analytics events we send and their allowed values. Every property comes from one of
 * these lists, so nothing free-form (a route, a file name, a Strava id) can reach PostHog.
 */

export const PARTNERS = ['catalina', 'mallorcaruns'] as const;
export const PLACEMENTS = ['sidebar', 'race_tooltip', 'race_banner'] as const;
export const ROUTE_SOURCES = ['gpx', 'komoot', 'strava', 'share', 'famous'] as const;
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

/** Sent from the browser. */
export type ClientEvent =
	| {
			event: 'route_checked';
			source: RouteSource;
			outcome: 'clear' | 'blocked';
			affected_count: number;
	  }
	| { event: 'route_checked'; source: RouteSource; outcome: 'error'; failure: Failure }
	| { event: 'ride_date_picked'; source: RouteSource };

/** Sent from the worker. */
export type ServerEvent =
	| { event: 'partner_click'; partner: Partner; placement?: Placement; race?: string }
	| { event: 'strava_connected'; outcome: StravaOutcome };

/** Mallorca Runs race slugs, as in `mallorcaruns.com/races/<slug>/`. */
export const RACE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
	return typeof value === 'string' && (list as readonly string[]).includes(value);
}
