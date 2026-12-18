<script lang="ts">
	import { formatWhole } from '$lib/format';
	import { compass } from '$lib/weather';
	import { m } from '$lib/paraglide/messages';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';

	/** Wind speed (km/h) and the direction it blows from; the arrow points where it blows to. */
	let { kmh, from, gust }: { kmh: number; from: number; gust?: number } = $props();
</script>

<span
	class="inline-flex items-center gap-1 whitespace-nowrap"
	title={m.weather_wind_from({ dir: compass(from) })}
>
	<ArrowUp
		class="size-3.5 shrink-0"
		style="transform: rotate({from + 180}deg)"
		aria-hidden="true"
	/>
	<span>{formatWhole(kmh)} km/h {compass(from)}</span>
	{#if gust !== undefined}
		<span class="text-muted-foreground">({m.weather_gusts({ kmh: formatWhole(gust) })})</span>
	{/if}
</span>
