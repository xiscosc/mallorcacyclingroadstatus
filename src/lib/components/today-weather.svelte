<script lang="ts">
	import type { SpotWeather } from '$lib/weather';
	import WeatherIcon from '$lib/components/weather-icon.svelte';
	import Wind from '$lib/components/wind.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import Droplets from '@lucide/svelte/icons/droplets';

	let { weather }: { weather: Promise<SpotWeather[]> } = $props();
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
