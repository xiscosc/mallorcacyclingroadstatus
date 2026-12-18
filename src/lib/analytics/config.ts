/** Where analytics go: PostHog's EU cloud. */

/** PostHog's managed reverse proxy on our own subdomain, so blockers skip it and the worker isn't hit. */
export const POSTHOG_PROXY_ORIGIN = 'https://rlx.mallorcacyclingroads.cc';

/** Ingestion for server-side events. */
export const POSTHOG_API_ORIGIN = 'https://eu.i.posthog.com';
/** PostHog's app, for links from the toolbar. */
export const POSTHOG_UI_ORIGIN = 'https://eu.posthog.com';
