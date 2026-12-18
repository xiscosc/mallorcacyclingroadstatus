<script lang="ts">
	import type { DaySummary } from '$lib/weather';
	import WeatherIcon from '$lib/components/weather-icon.svelte';
	import { compass } from '$lib/weather';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { DateTime } from 'luxon';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';

	/** The next days at a glance; `place` names where the forecast is for. */
	let { days, place }: { days: DaySummary[]; place: string } = $props();
	const nf = $derived(new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 0 }));
	const nf1 = $derived(new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }));
</script>

{#if days.length}
	<div>
		<div class="overflow-x-auto">
			<table class="w-full min-w-[32rem] text-center text-xs">
				<caption class="pb-2 text-left text-sm text-muted-foreground">
					{m.weather_strip_caption({ place })}
				</caption>
				<thead>
					<tr class="text-muted-foreground">
						{#each days as d (d.date)}
							<th scope="col" class="px-1 pb-1 font-medium">
								{DateTime.fromISO(d.date).setLocale(getLocale()).toFormat('ccc d')}
							</th>
						{/each}
					</tr>
				</thead>
				<tbody>
					<tr>
						{#each days as d (d.date)}
							<td class="px-1 py-1"><WeatherIcon symbol={d.symbol} class="mx-auto size-5" /></td>
						{/each}
					</tr>
					<tr>
						{#each days as d (d.date)}
							<td class="px-1 py-0.5 whitespace-nowrap">
								<strong>{nf.format(d.tempMaxC)}°</strong>
								<span class="text-muted-foreground">{nf.format(d.tempMinC)}°</span>
							</td>
						{/each}
					</tr>
					<tr class="text-muted-foreground">
						{#each days as d (d.date)}
							<td class="px-1 py-0.5 whitespace-nowrap">{nf1.format(d.precipMm)} mm</td>
						{/each}
					</tr>
					<tr>
						{#each days as d (d.date)}
							<td
								class="px-1 py-0.5 whitespace-nowrap"
								title={m.weather_wind_from({ dir: compass(d.windFrom) })}
							>
								<ArrowUp
									class="inline size-3"
									style="transform: rotate({d.windFrom + 180}deg)"
									aria-hidden="true"
								/>
								{nf.format(d.windKmh)}
							</td>
						{/each}
					</tr>
				</tbody>
			</table>
		</div>
		<p class="pt-1 text-[10px] text-muted-foreground">
			{m.weather_strip_note()} ·
			<a
				href="https://www.met.no/en"
				target="_blank"
				rel="noopener noreferrer"
				class="underline underline-offset-2">{m.weather_credit()}</a
			>
		</p>
	</div>
{/if}
