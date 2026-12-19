import { building } from '$app/environment';
import { isRedirect, type Handle, type HandleServerError } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { captureServerError, requestTarget, trackingContextHandle } from '$lib/server/analytics';
import { getTextDirection } from '$lib/paraglide/runtime';
import { paraglideMiddleware } from '$lib/paraglide/server';

const handleParaglide: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ request, locale }) => {
		event.request = request;

		return resolve(event, {
			transformPageChunk: ({ html }) =>
				html
					.replace('%paraglide.lang%', locale)
					.replace('%paraglide.dir%', getTextDirection(locale))
		});
	});

// Prerendered assets have no visitor or Cloudflare environment bindings.
export const handle: Handle = building
	? handleParaglide
	: sequence(trackingContextHandle, handleParaglide);

/** Unexpected server errors (5xx) go to PostHog's error tracking. */
export const handleError: HandleServerError = ({ error, event, status }) => {
	if (building || isRedirect(error) || status < 500) return;
	captureServerError(requestTarget(event), error, {
		where: 'request',
		route: event.route.id ?? 'unknown'
	});
};
