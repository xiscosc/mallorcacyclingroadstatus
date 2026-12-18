import type { Cookies, Handle, RequestEvent } from '@sveltejs/kit';
import { PostHog } from 'posthog-node';
import { POSTHOG_API_ORIGIN } from '$lib/analytics/config';
import {
	PARTNERS,
	PLACEMENTS,
	RACE_SLUG,
	STRAVA_OUTCOMES,
	isOneOf,
	type ServerEvent
} from '$lib/analytics/events';

/**
 * Server-side PostHog (`posthog-node`, Workers build): events the browser can't send and
 * errors from the worker, on the same visitor and session as the browser's events.
 * Everything is a no-op without `POSTHOG_KEY` and never throws.
 */

/** Who made the request, gathered once per request by `trackingContextHandle`. */
export interface TrackingContext {
	ip: string | null;
	userAgent: string | null;
	currentUrl: string;
	referrer: string | null;
	country: string | null;
	/** The browser's PostHog ids; missing until the visitor accepts cookies. */
	distinctId?: string;
	sessionId?: string;
	windowId?: string;
}

/** Where one request's (or one cron run's) analytics go. */
export interface AnalyticsTarget {
	key: string | undefined;
	/** Keeps the worker alive until PostHog has the data, without delaying the response. */
	waitUntil(promise: Promise<unknown>): void;
	context?: TrackingContext;
}

export const trackingContextHandle: Handle = ({ event, resolve }) => {
	event.locals.trackingContext = trackingContextOf(event);
	return resolve(event);
};

export function requestTarget(event: Pick<RequestEvent, 'platform' | 'locals'>) {
	const { platform, locals } = event;
	if (!platform) return undefined;
	return {
		key: platform.env.POSTHOG_KEY,
		waitUntil: (promise: Promise<unknown>) => platform.context.waitUntil(promise),
		context: locals.trackingContext
	} satisfies AnalyticsTarget;
}

export function visitorCountry(platform: App.Platform | undefined): string | null {
	const country = platform?.cf?.country;
	return typeof country === 'string' && /^[A-Z]{2}$/.test(country) ? country : null;
}

export function captureServer(target: AnalyticsTarget | undefined, e: ServerEvent): void {
	const posthog = clientFor(target);
	if (!target || !posthog || !isValid(e)) return;
	const { event, ...properties } = e;
	const sending = posthog.captureImmediate({
		distinctId: distinctIdOf(target.context),
		event,
		properties: { ...properties, ...contextProperties(target.context) }
	});
	target.waitUntil(logFailure(sending, event));
}

/** Sends an error to PostHog's error tracking. `details` says where it happened. */
export function captureServerError(
	target: AnalyticsTarget | undefined,
	error: unknown,
	details: Record<string, string>
): void {
	const posthog = clientFor(target);
	if (!target || !posthog) return;
	const sending = posthog.captureExceptionImmediate(error, {
		distinctId: distinctIdOf(target.context),
		properties: { ...details, ...contextProperties(target.context) }
	});
	target.waitUntil(logFailure(sending, '$exception'));
}

/**
 * Same-origin `fetch` calls carry the browser's ids as `tracing_headers`. Page navigations
 * (partner links, the Strava callback) don't, so those come from the cookie posthog-js
 * keeps once the visitor accepts cookies.
 */
function trackingContextOf(event: RequestEvent): TrackingContext {
	const { request, url, platform, cookies } = event;
	const header = (name: string) => request.headers.get(name) ?? undefined;
	const stored = browserIds(cookies, platform?.env.POSTHOG_KEY);
	return {
		ip: request.headers.get('cf-connecting-ip') ?? safeClientAddress(event),
		userAgent: request.headers.get('user-agent'),
		currentUrl: url.href,
		referrer: request.headers.get('referer'),
		country: visitorCountry(platform),
		distinctId: realDistinctId(header('x-posthog-distinct-id')) ?? stored?.distinctId,
		sessionId: header('x-posthog-session-id') ?? stored?.sessionId,
		windowId: header('x-posthog-window-id')
	};
}

/** posthog-js storage: `ph_<key>_posthog`, JSON with `distinct_id` and `$sesid: [lastActivity, sessionId, start]`. */
function browserIds(cookies: Cookies, key: string | undefined) {
	const stored = key ? parseJsonObject(cookies.get(`ph_${key}_posthog`)) : undefined;
	if (!stored) return undefined;
	const sessionId = Array.isArray(stored.$sesid) ? stored.$sesid[1] : undefined;
	return {
		distinctId: realDistinctId(stored.distinct_id),
		sessionId: typeof sessionId === 'string' ? sessionId : undefined
	};
}

/** Cookieless events share a placeholder id that PostHog replaces with its own hash. */
function realDistinctId(id: unknown): string | undefined {
	return typeof id === 'string' && !id.startsWith('$posthog_cookieless') ? id : undefined;
}

function safeClientAddress(event: RequestEvent): string | null {
	try {
		return event.getClientAddress();
	} catch {
		return null;
	}
}

function parseJsonObject(text: string | undefined): Record<string, unknown> | undefined {
	if (!text) return undefined;
	try {
		const value: unknown = JSON.parse(text);
		return value && typeof value === 'object' ? (value as Record<string, unknown>) : undefined;
	} catch {
		return undefined;
	}
}

/** One client per request, sending at once: PostHog's advice for Workers, which can stop any time. */
function clientFor(target: AnalyticsTarget | undefined): PostHog | undefined {
	if (!target?.key) return undefined;
	return new PostHog(target.key, { host: POSTHOG_API_ORIGIN, flushAt: 1, flushInterval: 0 });
}

/** The browser's visitor when known; otherwise one id per IP and browser, as anonymous. */
function distinctIdOf(context: TrackingContext | undefined): string {
	if (context?.distinctId) return context.distinctId;
	if (context?.ip) return `anon-${context.ip}-${context.userAgent ?? 'no-agent'}`;
	return crypto.randomUUID();
}

function contextProperties(context: TrackingContext | undefined) {
	return {
		$ip: context?.ip ?? undefined,
		$user_agent: context?.userAgent ?? undefined,
		$current_url: context?.currentUrl,
		$referrer: context?.referrer ?? undefined,
		$session_id: context?.sessionId,
		$window_id: context?.windowId,
		cf_country: context?.country ?? undefined,
		$process_person_profile: false
	};
}

async function logFailure(sending: Promise<void>, event: string): Promise<void> {
	try {
		await sending;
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
