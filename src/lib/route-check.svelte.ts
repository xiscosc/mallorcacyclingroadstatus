import { deserialize } from '$app/forms';
import { parseGpx, findAffectedIncidents, type ParsedGpx } from './gpx';
import { densify, DENSIFY_M, type StoredShare } from './share';
import { fetchStravaRouteGpx, parseStravaUrl } from './strava';
import { isBusOnlyClosure } from './cycling-roads';
import type { Incident } from '$lib/incidents';
import { m } from '$lib/paraglide/messages';
import { DateTime } from 'luxon';

// Mallorca (incl. Cabrera) padded by ~100 km: loose on purpose, it only rejects routes elsewhere.
const AREA = { west: 1.09, east: 4.68, south: 38.23, north: 40.87 };
const inArea = ([lng, lat]: [number, number]) =>
	lng >= AREA.west && lng <= AREA.east && lat >= AREA.south && lat <= AREA.north;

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
		if (!parsed.coordinates.every(inArea)) throw new Error(m.error_route_outside_mallorca());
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
		} catch (err) {
			error = err instanceof Error ? err.message : m.error_failed_parse_gpx();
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
				error =
					(result.data as { error?: string } | undefined)?.error ?? m.error_komoot_request_failed();
				return;
			}
			if (result.type !== 'success' || !result.data) {
				error = m.error_unexpected_response();
				return;
			}
			const data = result.data as { name?: string; coordinates: [number, number][] };
			await checkTrack({ name: data.name, coordinates: data.coordinates });
		} catch (err) {
			error = err instanceof Error ? err.message : m.error_failed_load_komoot();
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
			const gpx = await fetchStravaRouteGpx(routeId, accessToken.trim());
			await checkTrack(parseGpx(gpx));
			stravaRouteId = routeId;
		} catch (err) {
			error = err instanceof Error ? err.message : m.error_failed_load_strava();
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
		} catch (err) {
			error = err instanceof Error ? err.message : m.error_invalid_share_link();
		} finally {
			isProcessing = false;
		}
	}

	async function loadStrava(url: string, accessToken: string): Promise<void> {
		const parsed = parseStravaUrl(url);
		if (!parsed) {
			error = m.error_invalid_strava_url();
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
		set rideDate(value: string) {
			rideDate = value;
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
