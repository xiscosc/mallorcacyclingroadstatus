<script lang="ts">
	import type { RouteChecker } from '$lib/route-check.svelte';
	import { routeWeatherPoint, todayIso, type DaySummary } from '$lib/weather';
	import DayWeather from '$lib/components/day-weather.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { DateTime } from 'luxon';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';

	/** The ride day's forecast at the middle of the route. */
	let { checker }: { checker: RouteChecker } = $props();

	const date = $derived(checker.rideDate || todayIso());
	// A hidden route (someone's Strava share) gets no weather: its points stay in the browser.
	const point = $derived(
		checker.track && !checker.routeHidden ? routeWeatherPoint(checker.track.coordinates) : null
	);
	const url = $derived(
		point ? `/api/weather?p=${point.lat.toFixed(3)},${point.lng.toFixed(3)}&date=${date}` : null
	);

	type Result = { url: string; summary: DaySummary | null; failed?: boolean };
	let result = $state.raw<Result | null>(null);
	const current = $derived(result?.url === url ? result : null);

	// Refetches when the route or the date changes; an aborted request never lands.
	$effect(() => {
		const target = url;
		if (!target) return;
		const ctrl = new AbortController();
		fetch(target, { signal: ctrl.signal })
			.then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
			.then((body: { points: (DaySummary | null)[] }) => {
				result = { url: target, summary: body.points[0] ?? null };
			})
			.catch(() => {
				if (!ctrl.signal.aborted) result = { url: target, summary: null, failed: true };
			});
		return () => ctrl.abort();
	});

	const dayLabel = $derived(
		date === todayIso()
			? m.weather_today()
			: DateTime.fromISO(date).setLocale(getLocale()).toFormat('cccc d LLL')
	);
</script>

{#if url}
	<section class="mt-3 flex flex-col gap-1 rounded-md border bg-background/70 px-3 py-2.5 text-xs">
		<h3 class="flex items-center justify-between gap-2 text-sm font-semibold text-foreground">
			{m.weather_title({ day: dayLabel })}
			{#if !current}<LoaderCircle class="size-4 animate-spin text-muted-foreground" />{/if}
		</h3>
		{#if current?.failed}
			<p class="text-muted-foreground">{m.weather_failed()}</p>
		{:else if current && !current.summary}
			<p class="text-muted-foreground">{m.weather_out_of_range()}</p>
		{:else if current?.summary}
			<p class="text-muted-foreground"><DayWeather summary={current.summary} /></p>
		{/if}
		<p class="text-[10px] text-muted-foreground">
			{m.weather_hours_note()} ·
			<a
				href="https://www.met.no/en"
				target="_blank"
				rel="noopener noreferrer"
				class="underline underline-offset-2">{m.weather_credit()}</a
			>
		</p>
	</section>
{/if}
