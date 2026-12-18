import { deserialize } from '$app/forms';
import {
	parseGpx,
	findAffectedIncidents,
	incidentSpans,
	type ParsedGpx,
	type TrackSpan
} from './gpx';
import { buildProfile } from './elevation';
import { inArea } from './area';
import { famousRoute, loadGeometry, routeName } from './famous-routes';
import { densify, DENSIFY_M, type StoredShare } from './share';
import { fetchStravaRouteGpx, parseStravaUrl } from './strava';
import { isBusOnlyClosure } from './cycling-roads';
import { isActiveOn, type Incident } from '$lib/incidents';
import { m } from '$lib/paraglide/messages';
import { track as trackEvent } from '$lib/analytics/client.svelte';
import type { Failure, RouteSource } from '$lib/analytics/events';

/** A failed route check: `message` is shown to the rider, `failure` goes to analytics. */
class RouteCheckError extends Error {
	constructor(
		readonly failure: Failure,
		message: string
	) {
		super(message);
	}
}

/** Rethrows whatever a step threw as a `RouteCheckError` with this failure code. */
const failAs =
	(failure: Failure) =>
	(err: unknown): never => {
		throw new RouteCheckError(failure, err instanceof Error ? err.message : String(err));
	};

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
	/** Set when the checked route is one of the built-in famous routes. */
	let famousSlug = $state<string | null>(null);
	/** A Strava route opened from someone's share: checked, but not drawn (Strava API terms). */
	let routeHidden = $state(false);
	let error = $state<string | null>(null);
	let isProcessing = $state(false);
	/** `yyyy-MM-dd` the rider picked; empty means any day. Filters the banner and the map. */
	let rideDate = $state('');
	/** Track point under the rider's cursor, on the altitude chart or the map; shared by both. */
	let hoverIndex = $state<number | null>(null);
	/** Where the current route came from, and whether its date was picked yet (analytics only). */
	let source: RouteSource | null = null;
	let datePicked = false;

	const affectedIds = $derived(
		// Rebuilt by `$derived` on every change and never mutated, so a plain Set is enough.
		new Set([...(affected?.map((i) => i.id) ?? []), ...(busOnly?.map((i) => i.id) ?? [])])
	);

	// Hidden routes (Strava shares) show no profile: it would be Strava data shown to someone else.
	const profile = $derived(track && !routeHidden ? buildProfile(track) : null);

	/** Where each hit sits along the track, for the altitude chart's closure bands. */
	const spans = $derived.by(() => {
		if (!track || !profile) return [];
		const parsed = track;
		return [...(affected ?? []), ...(busOnly ?? [])].map(
			(incident): { incident: Incident; spans: TrackSpan[] } => ({
				incident,
				spans: incidentSpans(parsed, incident)
			})
		);
	});

	const onRideDate = (inc: Incident) => !rideDate || isActiveOn(inc, rideDate);

	async function checkTrack(parsed: ParsedGpx): Promise<void> {
		if (!parsed.coordinates.every(inArea)) {
			throw new RouteCheckError('outside_area', m.error_route_outside_mallorca());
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

	/**
	 * Clears the previous route, runs one check and reports it. A thrown `RouteCheckError`
	 * carries its own message and failure code; anything else falls back to `otherwise`.
	 */
	async function runCheck(
		from: RouteSource,
		otherwise: { failure: Failure; message: string },
		check: () => Promise<void>
	): Promise<void> {
		clear();
		isProcessing = true;
		try {
			await check();
			reportResult(from);
		} catch (err) {
			error = err instanceof Error ? err.message : otherwise.message;
			reportFailure(from, err instanceof RouteCheckError ? err.failure : otherwise.failure);
		} finally {
			isProcessing = false;
		}
	}

	function reportResult(from: RouteSource): void {
		startTrackingDatePick(from);
		const count = affected?.length ?? 0;
		trackEvent({
			event: 'route_checked',
			source: from,
			outcome: count ? 'blocked' : 'clear',
			affected_count: count
		});
	}

	function reportFailure(from: RouteSource, failure: Failure): void {
		startTrackingDatePick(from);
		trackEvent({ event: 'route_checked', source: from, outcome: 'error', failure });
	}

	function startTrackingDatePick(from: RouteSource): void {
		source = from;
		datePicked = false;
	}

	function reportDatePick(): void {
		if (!source || datePicked) return;
		datePicked = true;
		trackEvent({ event: 'ride_date_picked', source });
	}

	function loadGpx(file: File): Promise<void> {
		return runCheck('gpx', { failure: 'bad_file', message: m.error_failed_parse_gpx() }, async () =>
			checkTrack(parseGpx(await file.text()))
		);
	}

	function loadKomoot(url: string, turnstileToken: string): Promise<void> {
		return runCheck(
			'komoot',
			{ failure: 'fetch_failed', message: m.error_failed_load_komoot() },
			async () => checkTrack(await fetchKomootRoute(url, turnstileToken))
		);
	}

	async function fetchKomootRoute(url: string, turnstileToken: string): Promise<ParsedGpx> {
		const form = new FormData();
		form.set('url', url);
		form.set('cf-turnstile-response', turnstileToken);
		const res = await fetch('?/komoot', { method: 'POST', body: form });
		const result = deserialize(await res.text());
		if (result.type === 'failure') {
			const message = (result.data as { error?: string } | undefined)?.error;
			throw new RouteCheckError(
				komootFailure(result.status, message),
				message ?? m.error_komoot_request_failed()
			);
		}
		if (result.type !== 'success' || !result.data) {
			throw new RouteCheckError('other', m.error_unexpected_response());
		}
		const data = result.data as {
			name?: string;
			coordinates: [number, number][];
			elevations?: (number | null)[];
		};
		return { name: data.name, coordinates: data.coordinates, elevations: data.elevations };
	}

	function loadStrava(url: string, accessToken: string): Promise<void> {
		return runStravaCheck(async () => {
			const parsed = parseStravaUrl(url);
			if (!parsed) throw new RouteCheckError('bad_url', m.error_invalid_strava_url());
			await checkStravaRoute(parsed.routeId, accessToken);
		});
	}

	function loadStravaRouteId(routeId: string, accessToken: string): Promise<void> {
		return runStravaCheck(() => checkStravaRoute(routeId, accessToken));
	}

	function runStravaCheck(check: () => Promise<void>): Promise<void> {
		return runCheck(
			'strava',
			{ failure: 'bad_file', message: m.error_failed_load_strava() },
			check
		);
	}

	async function checkStravaRoute(routeId: string, accessToken: string): Promise<void> {
		const gpx = await fetchStravaRouteGpx(routeId, accessToken.trim()).catch(
			failAs('fetch_failed')
		);
		await checkTrack(parseGpx(gpx));
		stravaRouteId = routeId;
	}

	/** A route from a share link; `null` when the share has expired or never existed. */
	function loadShared(shared: StoredShare | null): Promise<void> {
		return runCheck(
			'share',
			{ failure: 'other', message: m.error_invalid_share_link() },
			async () => {
				if (!shared) throw new RouteCheckError('expired_share', m.error_invalid_share_link());
				// Shares hold a simplified route: refill it so the point-based check can't skip a closure.
				await checkTrack({ name: shared.name, ...densify(shared, DENSIFY_M) });
				rideDate = shared.date ?? '';
				stravaRouteId = shared.strava?.routeId ?? null;
				routeHidden = !!shared.strava;
			}
		);
	}

	/** One of the built-in famous routes (`$lib/famous-routes`). */
	function loadFamous(slug: string): Promise<void> {
		return runCheck(
			'famous',
			{ failure: 'other', message: m.error_unexpected_response() },
			async () => {
				const route = famousRoute(slug);
				const geometry = route && (await loadGeometry(slug));
				if (!route || !geometry) throw new RouteCheckError('other', m.error_unexpected_response());
				// Stored simplified like shares: refill so the point-based check can't skip a closure.
				await checkTrack({ name: routeName(route), ...densify(geometry, DENSIFY_M) });
				famousSlug = slug;
			}
		);
	}

	function clear(): void {
		track = null;
		famousSlug = null;
		affected = null;
		busOnly = null;
		stravaRouteId = null;
		routeHidden = false;
		rideDate = '';
		hoverIndex = null;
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
		get famousSlug() {
			return famousSlug;
		},
		get isProcessing() {
			return isProcessing;
		},
		get affectedIds() {
			return affectedIds;
		},
		get profile() {
			return profile;
		},
		get spans() {
			return spans;
		},
		get hoverIndex() {
			return hoverIndex;
		},
		set hoverIndex(value: number | null) {
			hoverIndex = value;
		},
		get rideDate() {
			return rideDate;
		},
		/** Only the rider's own picks come through here; loaders set the date directly. */
		set rideDate(value: string) {
			rideDate = value;
			if (value) reportDatePick();
		},
		onRideDate,
		loadGpx,
		loadKomoot,
		loadStrava,
		loadStravaRouteId,
		loadShared,
		loadFamous,
		clear
	};
}

export type RouteChecker = ReturnType<typeof createRouteChecker>;
