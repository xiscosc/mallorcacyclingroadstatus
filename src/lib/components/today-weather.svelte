<script lang="ts">
	import type { SpotWeather } from '$lib/weather';
	import WeatherIcon from '$lib/components/weather-icon.svelte';
	import Wind from '$lib/components/wind.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { regionById, regionName } from '$lib/regions';
	import { resolve } from '$app/paths';
	import Droplets from '@lucide/svelte/icons/droplets';
	import Trophy from '@lucide/svelte/icons/trophy';

	let { weather, pick }: { weather: Promise<SpotWeather[]>; pick: Promise<string | null> } =
		$props();
	const nf = $derived(new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 0 }));
	const nf1 = $derived(new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }));
</script>

{#await weather then spots}
	{#if spots.some((s) => s.summary)}
		<section aria-labelledby="today-weather" class="pb-4">
			<h2
				id="today-weather"
				class="pb-2 text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase"
			>
				{m.weather_today_title()}
			</h2>
			<ul class="flex flex-col divide-y border-y text-xs">
				{#each spots as { spot, summary } (spot.id)}
					{#if summary}
						<li class="flex items-center gap-2 py-1.5">
							<span class="min-w-0 flex-1 truncate font-medium">{spot.name}</span>
							<WeatherIcon symbol={summary.symbol} class="size-4 shrink-0" />
							<span class="w-14 text-right whitespace-nowrap">
								<strong>{nf.format(summary.tempMaxC)}°</strong>
								<span class="text-muted-foreground">{nf.format(summary.tempMinC)}°</span>
							</span>
							{#if summary.precipMm > 0}
								<span
									class="inline-flex items-center gap-0.5 whitespace-nowrap text-muted-foreground"
								>
									<Droplets class="size-3" aria-hidden="true" />{nf1.format(summary.precipMm)}
								</span>
							{/if}
							<span class="w-24 text-right"
								><Wind kmh={summary.windKmh} from={summary.windFrom} /></span
							>
						</li>
					{/if}
				{/each}
			</ul>
			{#await pick then id}
				{@const region = id ? regionById(id) : undefined}
				{#if region}
					<a
						href={resolve('/where-to-ride')}
						class="mt-2 flex items-center gap-1.5 text-xs font-medium hover:underline"
					>
						<Trophy class="size-3.5 shrink-0" aria-hidden="true" />
						{m.home_today_pick({ region: regionName(region) })}
					</a>
				{/if}
			{/await}
			<p class="pt-1 text-[10px] text-muted-foreground">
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
{/await}
