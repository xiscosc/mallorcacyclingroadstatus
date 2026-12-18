/** Where analytics go: PostHog's EU cloud, reached through our own `/rlx` proxy. */

/** Same-origin proxy path (`src/routes/rlx/[...path]/+server.ts`). A dull name so blockers skip it. */
export const ANALYTICS_PROXY_PATH = '/rlx';

export const POSTHOG_API_ORIGIN = 'https://eu.i.posthog.com';
/** Serves the SDK's lazy-loaded code (`/static/…`) and remote config (`/array/…`). */
export const POSTHOG_ASSET_ORIGIN = 'https://eu-assets.i.posthog.com';
/** PostHog's app, for links from the toolbar. */
export const POSTHOG_UI_ORIGIN = 'https://eu.posthog.com';
