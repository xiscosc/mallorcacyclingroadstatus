<script lang="ts">
	import {
		Map,
		MapControls,
		MapMarker,
		MarkerContent,
		MarkerTooltip
	} from '$lib/components/ui/map';
	import type { Map as MapLibreMap, GeoJSONSource, LngLatBoundsLike } from 'maplibre-gl';
	import { CYCLING_ROAD_REGIONS } from '$lib/cycling-roads';
	import { REGION_SPOT } from '$lib/weather-spots';
	import { regionName } from '$lib/regions';
	import { theme } from '$lib/theme';
	import { m } from '$lib/paraglide/messages';
	import roads from '$lib/region-roads.json';

	let { regionId, onselect }: { regionId: string; onselect?: (id: string) => void } = $props();
	let map = $state.raw<MapLibreMap | null>(null);

	// Simplified OpenStreetMap ways matching the region's road references, not administrative borders.
	const lines = $derived(roads[regionId as keyof typeof roads]);
	const geometry = $derived({ type: 'MultiLineString' as const, coordinates: lines });
	const bounds = $derived.by((): LngLatBoundsLike => {
		if (onselect) return [2.33, 39.25, 3.49, 39.98];
		const points = lines.flat();
		const xs = points.map(([x]) => x);
		const ys = points.map(([, y]) => y);
		return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
	});

	function drawRoads() {
		if (!map || map.getSource('region-roads')) return;
		map.addSource('region-roads', { type: 'geojson', data: geometry });
		for (const [id, width, opacity] of [
			['area', 16, 0.1],
			['road', 2.5, 0.95]
		] as const) {
			map.addLayer({
				id: `region-${id}`,
				source: 'region-roads',
				type: 'line',
				layout: { 'line-cap': 'round', 'line-join': 'round' },
				paint: {
					'line-color': $theme === 'dark' ? '#88dfb1' : '#176b44',
					'line-width': width,
					'line-opacity': opacity
				}
			});
		}
	}

	$effect(() => {
		// Track selection even before the map style has loaded its source.
		const data = geometry;
		map?.getSource<GeoJSONSource>('region-roads')?.setData(data);
	});
</script>

<div class="relative h-[clamp(20rem,46svh,27rem)] overflow-hidden rounded-[10px] border">
	<Map
		bind:map
		options={{ bounds, fitBoundsOptions: { padding: 32 }, scrollZoom: false }}
		onstyleloaded={drawRoads}
	>
		{#if onselect}
			{#each CYCLING_ROAD_REGIONS as region, index (region.id)}
				{@const spot = REGION_SPOT[region.id]}
				<MapMarker longitude={spot.lon} latitude={spot.lat} onclick={() => onselect?.(region.id)}>
					<MarkerContent>
						<button
							type="button"
							class="grid size-7 place-items-center rounded-full border-2 border-white bg-card text-xs font-bold text-card-foreground shadow-md aria-pressed:bg-[#176b44] aria-pressed:text-white"
							aria-label={regionName(region)}
							aria-pressed={region.id === regionId}>{index + 1}</button
						>
					</MarkerContent>
					<MarkerTooltip>{regionName(region)}</MarkerTooltip>
				</MapMarker>
			{/each}
		{/if}
		<MapControls showFullscreen />
	</Map>
</div>
<p class="mt-1 text-[10px] text-muted-foreground">{m.region_map_credit()}</p>
