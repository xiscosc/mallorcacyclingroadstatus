<script lang="ts">
	import { familyName, START_NAME, trackName, type CatalogTrack } from '$lib/famous-routes';
	import { formatOneDecimal, formatWhole } from '$lib/format';
	import { m } from '$lib/paraglide/messages';

	let { track, compact = false }: { track: CatalogTrack; compact?: boolean } = $props();
	const name = $derived(compact && 'family' in track ? familyName(track.family) : trackName(track));
</script>

<span class="min-w-0 flex-1">
	<span
		class={[
			'block leading-tight font-semibold',
			compact ? 'text-[13px]' : 'text-sm group-hover:underline'
		]}>{name}</span
	>
	<span class="mt-1 flex flex-wrap gap-x-2 text-xs text-muted-foreground tabular-nums">
		<span>{formatOneDecimal(track.distanceM / 1000)} km</span>
		<span>↑ {formatWhole(track.gainM)} m</span>
		{#if 'avgGrade' in track}<span>{formatOneDecimal(track.avgGrade * 100)} %</span>{/if}
		{#if !compact}<span>{m.altitude_highest()} {formatWhole(track.maxM)} m</span>{/if}
	</span>
	{#if 'family' in track && track.family === 'coast' && track.start !== 'palma'}
		<span class="text-xs font-medium">{START_NAME[track.start]} → Andratx</span>
	{/if}
</span>
<svg
	viewBox="0 -1 63 27"
	aria-hidden="true"
	class="w-[26%] max-w-24 shrink-0 text-blue-600 dark:text-blue-400"
>
	<polygon points="0,26 {track.preview} 63,26" fill="currentColor" opacity="0.16" />
	<polyline
		points={track.preview}
		fill="none"
		stroke="currentColor"
		stroke-linejoin="round"
		stroke-width="1.25"
	/>
</svg>
