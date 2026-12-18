import type { PostHog, PostHogConfig } from 'posthog-js';
import { POSTHOG_PROXY_ORIGIN, POSTHOG_UI_ORIGIN } from './config';
import type { ClientEvent } from './events';

/**
 * PostHog in the browser (EU cloud), loaded only when `POSTHOG_KEY` is set.
 *
 * Until the visitor answers the cookie banner, and after they decline, usage is still
 * counted but without cookies or anything stored (PostHog's cookieless mode). Accepting
 * turns on cookies and the rest of PostHog: session replay, heatmaps, error tracking.
 */

export type CookieConsent = 'pending' | 'granted' | 'denied';

export interface AnalyticsSettings {
	key: string | null;
	locale: string;
	/** Cloudflare's guess: cookieless events get no GeoIP from PostHog. */
	country: string | null;
}

const CONFIG: Partial<PostHogConfig> = {
	api_host: POSTHOG_PROXY_ORIGIN,
	ui_host: POSTHOG_UI_ORIGIN,
	defaults: '2026-08-30',
	// Pending or declined consent both count as "rejected": cookieless, nothing stored.
	cookieless_mode: 'on_reject',
	opt_out_capturing_by_default: true,
	person_profiles: 'identified_only',
	capture_exceptions: true,
	capture_heatmaps: true,
	capture_dead_clicks: true,
	session_recording: { maskAllInputs: true },
	// Adds PostHog's ids to same-origin fetch calls, so server events join this visitor.
	tracing_headers: typeof window === 'undefined' ? [] : [window.location.hostname]
};

/** Events sent before the SDK finished loading, flushed once it has. */
const MAX_QUEUED_EVENTS = 20;
const queuedEvents: ClientEvent[] = [];

let posthog: PostHog | undefined;
/** `undefined` while PostHog is off or loading: there is nothing to consent to yet. */
let consent = $state<CookieConsent>();

export const analytics = {
	get consent() {
		return consent;
	}
};

export async function initAnalytics({ key, locale, country }: AnalyticsSettings): Promise<void> {
	if (posthog || !key || typeof window === 'undefined') return;
	const { default: client } = await import('posthog-js');
	client.init(key, CONFIG);
	client.register({ locale, cf_country: country ?? undefined });
	posthog = client;
	consent = client.get_explicit_consent_status();
	sendQueuedEvents();
}

export function track(e: ClientEvent): void {
	if (typeof window === 'undefined') return;
	if (posthog) send(e);
	else if (queuedEvents.length < MAX_QUEUED_EVENTS) queuedEvents.push(e);
}

export function acceptCookies(): void {
	if (!posthog) return;
	posthog.opt_in_capturing();
	consent = 'granted';
}

export function declineCookies(): void {
	if (!posthog) return;
	posthog.opt_out_capturing();
	consent = 'denied';
}

/** Forgets the visitor's answer, so the cookie banner asks again. */
export function resetCookieChoice(): void {
	if (!posthog) return;
	posthog.clear_opt_in_out_capturing();
	consent = 'pending';
}

function sendQueuedEvents(): void {
	for (const e of queuedEvents.splice(0)) send(e);
}

function send({ event, ...properties }: ClientEvent): void {
	posthog?.capture(event, properties);
}
