<script lang="ts">
	import { formatOneDecimal, formatWhole } from '$lib/format';
	import type { DaySummary } from '$lib/weather';
	import WeatherIcon from '$lib/components/weather-icon.svelte';
	import Wind from '$lib/components/wind.svelte';
	import Droplets from '@lucide/svelte/icons/droplets';

	/** One day's forecast on a line: sky, temperatures, rain, wind. */
	let { summary }: { summary: DaySummary } = $props();
</script>

<span class="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
	<WeatherIcon symbol={summary.symbol} class="size-4" />
	<span class="whitespace-nowrap">
		<strong class="text-foreground"
			>{formatWhole(summary.tempMinC)}–{formatWhole(summary.tempMaxC)}</strong
		> °C
	</span>
	<span class="inline-flex items-center gap-1 whitespace-nowrap">
		<Droplets class="size-3.5" aria-hidden="true" />{formatOneDecimal(summary.precipMm)} mm{#if summary.precipChance !== undefined}
			· {formatWhole(summary.precipChance)} %{/if}
	</span>
	<Wind kmh={summary.windKmh} from={summary.windFrom} gust={summary.gustKmh} />
</span>
