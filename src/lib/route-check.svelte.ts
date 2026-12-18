import { deserialize } from '$app/forms';
import { parseGpx, findAffectedIncidents, type ParsedGpx } from './gpx';
import { densify, DENSIFY_M, type StoredShare } from './share';
import { fetchStravaRouteGpx, parseStravaUrl } from './strava';
import { isBusOnlyClosure } from './cycling-roads';
import type { Incident } from '$lib/incidents';
import { m } from '$lib/paraglide/messages';
import { track as trackEvent, type Failure, type RouteSource } from '$lib/analytics';
import { DateTime } from 'luxon';

// Mallorca (incl. Cabrera) padded by ~100 km: loose on purpose, it only rejects routes elsewhere.
const AREA = { west: 1.09, east: 4.68, south: 38.23, north: 40.87 };
const inArea = ([lng, lat]: [number, number]) =>
	lng >= AREA.west && lng <= AREA.east && lat >= AREA.south && lat <= AREA.north;

/** Why a check failed, for analytics: errors are tagged where the cause is known. */
const failures = new WeakMap<object, Failure>();
const failWith =
	(failure: Failure) =>
	(err: unknown): never => {
		if (err && typeof err === 'object' && !failures.has(err)) failures.set(err, failure);
		throw err;
	};
const failureOf = (err: unknown, fallback: Failure): Failure =>
	(typeof err === 'object' && err !== null && failures.get(err)) || fallback;

/** Maps the `?/komoot` action's `fail()` to a failure code. */
function komootFailure(status: number, message: string | undefined): Failure {
	if (status === 403 || message?.startsWith('Captcha')) return 'captcha';
	if (status === 400) return 'bad_url';
	if (status === 502) return 'fetch_failed';
	return 'other';
}

/**
 * Reactive checker that takes a GPX file (soon: also a remote tour URL),
 * parses it, and flags incidents that intersect the track. Expose the returned
 * object to child components via props.
 */
export function createRouteChecker(getIncidents: () => Incident[]) {
	let track = $state<ParsedGpx | null>(null);
	let affected = $state<Incident[] | null>(null);
	let busOnly = $state<Incident[] | null>(null);
	/** Set when the checked route came from Strava, so the UI can link back to it. */
	let stravaRouteId = $state<string | null>(null);
	/** A Strava route opened from someone's share: checked, but not drawn (Strava API terms). */
	let routeHidden = $state(false);
	let error = $state<string | null>(null);
	let isProcessing = $state(false);
	/** `yyyy-MM-dd` the rider picked; empty means any day. Filters the banner and the map. */
	let rideDate = $state('');
	/** Where the current route came from, and whether its date was picked yet (analytics only). */
	let source: RouteSource | null = null;
	let datePicked = false;

	/** Counts one finished check: what it found, or why it failed. */
	function reportCheck(from: RouteSource, failure: Failure | null): void {
		source = from;
		datePicked = false;
		if (failure) {
			trackEvent({ event: 'route_checked', source: from, outcome: 'error', failure });
			return;
		}
		const count = affected?.length ?? 0;
		trackEvent({
			event: 'route_checked',
			source: from,
			outcome: count ? 'blocked' : 'clear',
			affected_count: count
		});
	}

	const affectedIds = $derived(
		// Rebuilt by `$derived` on every change and never mutated, so a plain Set is enough.
		new Set([...(affected?.map((i) => i.id) ?? []), ...(busOnly?.map((i) => i.id) ?? [])])
	);

	const onRideDate = (inc: Incident) => {
		if (!rideDate) return true;
		const day = DateTime.fromISO(rideDate, { zone: 'Europe/Madrid' });
		// Weekday-only closures skip weekends; public holidays aren't known, so those still count.
		if (inc.onlyClosedOnWeekDays && day.weekday > 5) return false;
		return (
			(!inc.startDate || inc.startDate <= day.endOf('day').toJSDate()) &&
			(!inc.endDate || inc.endDate >= day.startOf('day').toJSDate())
		);
	};

	async function checkTrack(parsed: ParsedGpx): Promise<void> {
		if (!parsed.coordinates.every(inArea)) {
			failWith('outside_area')(new Error(m.error_route_outside_mallorca()));
		}
		// Yield once so the loader paints before we start the distance math.
		await new Promise((r) => setTimeout(r, 0));
		const hits = await findAffectedIncidents(parsed, getIncidents());
		track = parsed;
		// Bus-only closures get their own note in the banner: they are not route
		// blockers for a cyclist, so they stay out of `affected`.
		busOnly = hits.filter(isBusOnlyClosure);
		affected = hits.filter((h) => !isBusOnlyClosure(h));
	}

	async function loadGpx(file: File): Promise<void> {
		error = null;
		track = null;
		affected = null;
		busOnly = null;
		stravaRouteId = null;
		routeHidden = false;
		rideDate = '';
		isProcessing = true;
		try {
			const text = await file.text();
			await checkTrack(parseGpx(text));
			reportCheck('gpx', null);
		} catch (err) {
			error = err instanceof Error ? err.message : m.error_failed_parse_gpx();
			reportCheck('gpx', failureOf(err, 'bad_file'));
		} finally {
			isProcessing = false;
		}
	}

	async function loadKomoot(url: string, turnstileToken: string): Promise<void> {
		error = null;
		track = null;
		affected = null;
		busOnly = null;
		stravaRouteId = null;
		routeHidden = false;
		rideDate = '';
		isProcessing = true;
		try {
			const form = new FormData();
			form.set('url', url);
			form.set('cf-turnstile-response', turnstileToken);
			const res = await fetch('?/komoot', { method: 'POST', body: form });
			const result = deserialize(await res.text());
			if (result.type === 'failure') {
				const message = (result.data as { error?: string } | undefined)?.error;
				error = message ?? m.error_komoot_request_failed();
				reportCheck('komoot', komootFailure(result.status, message));
				return;
			}
			if (result.type !== 'success' || !result.data) {
				error = m.error_unexpected_response();
				reportCheck('komoot', 'other');
				return;
			}
			const data = result.data as { name?: string; coordinates: [number, number][] };
			await checkTrack({ name: data.name, coordinates: data.coordinates });
			reportCheck('komoot', null);
		} catch (err) {
			error = err instanceof Error ? err.message : m.error_failed_load_komoot();
			reportCheck('komoot', failureOf(err, 'fetch_failed'));
		} finally {
			isProcessing = false;
		}
	}

	async function loadStravaRouteId(routeId: string, accessToken: string): Promise<void> {
		error = null;
		track = null;
		affected = null;
		busOnly = null;
		stravaRouteId = null;
		routeHidden = false;
		rideDate = '';
		isProcessing = true;
		try {
			const gpx = await fetchStravaRouteGpx(routeId, accessToken.trim()).catch(
				failWith('fetch_failed')
			);
			await checkTrack(parseGpx(gpx));
			stravaRouteId = routeId;
			reportCheck('strava', null);
		} catch (err) {
			error = err instanceof Error ? err.message : m.error_failed_load_strava();
			reportCheck('strava', failureOf(err, 'bad_file'));
		} finally {
			isProcessing = false;
		}
	}

	/** A route from a share link; `null` when the share has expired or never existed. */
	async function loadShared(shared: StoredShare | null): Promise<void> {
		error = null;
		track = null;
		affected = null;
		busOnly = null;
		stravaRouteId = null;
		routeHidden = false;
		rideDate = '';
		if (!shared) {
			error = m.error_invalid_share_link();
			reportCheck('share', 'expired_share');
			return;
		}
		isProcessing = true;
		try {
			// Shares hold a simplified route: refill it so the point-based check can't skip a closure.
			const coordinates = densify(shared.coordinates, DENSIFY_M);
			await checkTrack({ name: shared.name, coordinates });
			rideDate = shared.date ?? '';
			stravaRouteId = shared.strava?.routeId ?? null;
			routeHidden = !!shared.strava;
			reportCheck('share', null);
		} catch (err) {
			error = err instanceof Error ? err.message : m.error_invalid_share_link();
			reportCheck('share', failureOf(err, 'other'));
		} finally {
			isProcessing = false;
		}
	}

	async function loadStrava(url: string, accessToken: string): Promise<void> {
		const parsed = parseStravaUrl(url);
		if (!parsed) {
			error = m.error_invalid_strava_url();
			reportCheck('strava', 'bad_url');
			track = null;
			affected = null;
			busOnly = null;
			stravaRouteId = null;
			routeHidden = false;
			rideDate = '';
			return;
		}
		await loadStravaRouteId(parsed.routeId, accessToken);
	}

	function clear(): void {
		track = null;
		affected = null;
		busOnly = null;
		stravaRouteId = null;
		routeHidden = false;
		rideDate = '';
		error = null;
	}

	return {
		get track() {
			return track;
		},
		get affected() {
			return affected;
		},
		get busOnly() {
			return busOnly;
		},
		get error() {
			return error;
		},
		get stravaRouteId() {
			return stravaRouteId;
		},
		get routeHidden() {
			return routeHidden;
		},
		get isProcessing() {
			return isProcessing;
		},
		get affectedIds() {
			return affectedIds;
		},
		get rideDate() {
			return rideDate;
		},
		/** Only the rider's own picks come through here; loaders set the date directly. */
		set rideDate(value: string) {
			rideDate = value;
			if (value && source && !datePicked) {
				datePicked = true;
				trackEvent({ event: 'ride_date_picked', source });
			}
		},
		onRideDate,
		loadGpx,
		loadKomoot,
		loadStrava,
		loadStravaRouteId,
		loadShared,
		clear
	};
}

export type RouteChecker = ReturnType<typeof createRouteChecker>;
