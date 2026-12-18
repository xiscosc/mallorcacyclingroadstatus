<script lang="ts">
	import type { DaySummary } from '$lib/weather';
	import WeatherIcon from '$lib/components/weather-icon.svelte';
	import Wind from '$lib/components/wind.svelte';
	import { getLocale } from '$lib/paraglide/runtime';
	import Droplets from '@lucide/svelte/icons/droplets';

	/** One day's forecast on a line: sky, temperatures, rain, wind. */
	let { summary }: { summary: DaySummary } = $props();
	const nf = $derived(new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 0 }));
	const nf1 = $derived(new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }));
</script>

<span class="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
	<WeatherIcon symbol={summary.symbol} class="size-4" />
	<span class="whitespace-nowrap">
		<strong class="text-foreground"
			>{nf.format(summary.tempMinC)}–{nf.format(summary.tempMaxC)}</strong
		> °C
	</span>
	<span class="inline-flex items-center gap-1 whitespace-nowrap">
		<Droplets class="size-3.5" aria-hidden="true" />{nf1.format(summary.precipMm)} mm{#if summary.precipChance !== undefined}
			· {nf.format(summary.precipChance)} %{/if}
	</span>
	<Wind kmh={summary.windKmh} from={summary.windFrom} gust={summary.gustKmh} />
</span>
