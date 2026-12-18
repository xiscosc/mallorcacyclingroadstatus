import { loadHome } from '$lib/server/home';
import { fetchKomootTour, parseKomootUrl } from '$lib/server/komoot';
import { saveShare } from '$lib/server/shares';
import { verifyTurnstile } from '$lib/server/turnstile';
import { parseStoredShare } from '$lib/share';
import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

/** Far above a valid share (20,000 points), so junk is refused before parsing. */
const MAX_SHARE_CHARS = 500_000;

export const load: PageServerLoad = loadHome;

/** A failure to return when the form's Turnstile token doesn't verify; null when it does. */
async function checkCaptcha(form: FormData, platform: App.Platform | undefined, ip: string) {
	const token = form.get('cf-turnstile-response');
	if (typeof token !== 'string' || !token) return fail(400, { error: 'Captcha required' });
	const secret = platform?.env.TURNSTILE_SECRET;
	if (!secret) return fail(500, { error: 'Captcha not configured' });
	const ok = await verifyTurnstile(token, secret, ip);
	return ok ? null : fail(403, { error: 'Captcha verification failed' });
}

function parseJson(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		return null;
	}
}

export const actions: Actions = {
	komoot: async ({ request, fetch, platform, getClientAddress }) => {
		const form = await request.formData();
		const captchaFailure = await checkCaptcha(form, platform, getClientAddress());
		if (captchaFailure) return captchaFailure;
		const url = form.get('url');
		if (typeof url !== 'string' || !url.trim()) {
			return fail(400, { error: 'Missing URL' });
		}
		const parsed = parseKomootUrl(url);
		if (!parsed) return fail(400, { error: 'Not a valid Komoot tour URL' });
		try {
			const tour = await fetchKomootTour(parsed.tourId, parsed.shareToken, { fetch });
			return { name: tour.name, coordinates: tour.coordinates, elevations: tour.elevations };
		} catch (err) {
			return fail(502, { error: err instanceof Error ? err.message : 'Komoot fetch failed' });
		}
	},
	share: async ({ request, platform, getClientAddress }) => {
		const form = await request.formData();
		const captchaFailure = await checkCaptcha(form, platform, getClientAddress());
		if (captchaFailure) return captchaFailure;
		const kv = platform?.env.SHARES;
		if (!kv) return fail(500, { error: 'Sharing not configured' });
		const raw = form.get('share');
		const share =
			typeof raw === 'string' && raw.length <= MAX_SHARE_CHARS
				? parseStoredShare(parseJson(raw))
				: null;
		if (!share) return fail(400, { error: 'Invalid route' });
		return { id: await saveShare(kv, share) };
	}
};
