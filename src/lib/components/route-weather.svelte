<script lang="ts">
	import type { RouteChecker } from '$lib/route-check.svelte';
	import { encodePoints, samplePoints, todayIso, type DaySummary } from '$lib/weather';
	import WeatherIcon from '$lib/components/weather-icon.svelte';
	import Wind from '$lib/components/wind.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { DateTime } from 'luxon';
	import Droplets from '@lucide/svelte/icons/droplets';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';

	let { checker }: { checker: RouteChecker } = $props();

	const date = $derived(checker.rideDate || todayIso());
	// A hidden route (someone's Strava share) gets no weather: its points stay in the browser.
	const points = $derived(
		checker.track && !checker.routeHidden
			? samplePoints(checker.track.coordinates, checker.profile)
			: []
	);
	const url = $derived(
		points.length ? `/api/weather?p=${encodePoints(points)}&date=${date}` : null
	);

	type Result = { url: string; points?: (DaySummary | null)[]; failed?: boolean };
	let result = $state.raw<Result | null>(null);
	const current = $derived(result?.url === url ? result : null);

	// Fetching follows the route and the date; an aborted request never lands.
	$effect(() => {
		const target = url;
		if (!target) return;
		const ctrl = new AbortController();
		fetch(target, { signal: ctrl.signal })
			.then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
			.then((body: { points: (DaySummary | null)[] }) => {
				result = { url: target, points: body.points };
			})
			.catch(() => {
				if (!ctrl.signal.aborted) result = { url: target, failed: true };
			});
		return () => ctrl.abort();
	});

	const nf = $derived(new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 0 }));
	const nf1 = $derived(new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }));
	const dayLabel = $derived(
		date === todayIso()
			? m.weather_today()
			: DateTime.fromISO(date).setLocale(getLocale()).toFormat('cccc d LLL')
	);
	const label = (p: (typeof points)[number]) => {
		switch (p.label.kind) {
			case 'start':
				return m.weather_point_start();
			case 'finish':
				return m.weather_point_finish();
			case 'top':
				return m.weather_point_top({ ele: nf.format(p.ele ?? 0) });
			default:
				return m.weather_point_km({ km: p.label.km });
		}
	};
	const anyForecast = $derived(current?.points?.some(Boolean));
</script>

{#if url}
	<section class="mt-3 rounded-md border bg-background/70 text-foreground">
		<h3 class="flex items-center justify-between gap-2 px-3 pt-2.5 text-sm font-semibold">
			{m.weather_title({ day: dayLabel })}
			{#if !current}<LoaderCircle class="size-4 animate-spin text-muted-foreground" />{/if}
		</h3>
		{#if current?.failed}
			<p class="px-3 pt-1 pb-2.5 text-xs text-muted-foreground">{m.weather_failed()}</p>
		{:else if current && !anyForecast}
			<p class="px-3 pt-1 pb-2.5 text-xs text-muted-foreground">{m.weather_out_of_range()}</p>
		{:else if current?.points}
			<ul class="flex flex-col divide-y px-3 pt-1 text-xs">
				{#each points as p, i (p.lat + ',' + p.lng)}
					{@const s = current.points[i]}
					<li class="flex flex-col gap-0.5 py-1.5">
						<div class="flex items-center gap-2">
							<span class="min-w-0 flex-1 truncate font-medium">{label(p)}</span>
							{#if s}
								<WeatherIcon symbol={s.symbol} class="size-4 shrink-0" />
								<span class="whitespace-nowrap">
									<strong>{nf.format(s.tempMinC)}–{nf.format(s.tempMaxC)}</strong> °C
								</span>
							{:else}
								<span class="text-muted-foreground">—</span>
							{/if}
						</div>
						{#if s}
							<div class="flex flex-wrap items-center gap-x-3 text-muted-foreground">
								<span class="inline-flex items-center gap-1 whitespace-nowrap">
									<Droplets class="size-3.5" aria-hidden="true" />
									{nf1.format(s.precipMm)} mm{#if s.precipChance !== undefined}
										· {nf.format(s.precipChance)} %{/if}
								</span>
								<Wind kmh={s.windKmh} from={s.windFrom} gust={s.gustKmh} />
							</div>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
		<p class="px-3 pt-1 pb-2 text-[10px] text-muted-foreground">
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
