<script lang="ts">
	import {
		Map,
		MapControls,
		MapRoute,
		MapMarker,
		MarkerContent,
		MarkerTooltip
	} from '$lib/components/ui/map';
	import type { Map as MapLibreMap, LngLatBoundsLike } from 'maplibre-gl';
	import { STATUSES, statusFor } from '$lib/incident-status';
	import type { Incident, IncidentNote as Note } from '$lib/incidents';
	import type { RouteChecker } from '$lib/route-check.svelte';
	import { theme } from '$lib/theme';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import IncidentNote from '$lib/components/incident-note.svelte';
	import { DateTime } from 'luxon';
	import Route from '@lucide/svelte/icons/route';
	import Mountain from '@lucide/svelte/icons/mountain';
	import { formatWhole } from '$lib/format';

	let {
		checker,
		incidents,
		notes,
		overlayHeight = 0
	}: {
		checker: RouteChecker;
		incidents: Incident[];
		notes: Record<string, Note>;
		overlayHeight?: number;
	} = $props();

	const visible = $derived(incidents.filter(checker.onRideDate));
	const legend = $derived(
		Object.values(STATUSES).filter((status) => visible.some((i) => statusFor(i) === status))
	);
	const route = $derived(checker.routeHidden ? null : checker.track);
	const routeColor = $derived($theme === 'dark' ? '#88dfb1' : '#176b44');
	const fmtDate = (d: Date | undefined) =>
		d
			? DateTime.fromJSDate(d)
					.setZone('Europe/Madrid')
					.setLocale(getLocale())
					.toFormat('dd LLL HH:mm')
			: '—';

	const bounds: LngLatBoundsLike = [
		[2.3, 39.25],
		[3.5, 39.97]
	];
	const fitBoundsOptions = { padding: { top: 64, bottom: 40, left: 22, right: 22 } };
	let map = $state.raw<MapLibreMap | null>(null);

	// Fit the island after a layout change until the rider starts exploring the map.
	$effect(() => {
		const instance = map;
		if (!instance || route) return;
		const resize = instance.on('resize', () => {
			instance.fitBounds(bounds, { ...fitBoundsOptions, duration: 0 }, { fittingIsland: true });
		});
		const drag = instance.on('dragstart', () => resize.unsubscribe());
		const zoom = instance.on('zoomstart', (event) => {
			if (!('fittingIsland' in event)) resize.unsubscribe();
		});
		return () => {
			resize.unsubscribe();
			drag.unsubscribe();
			zoom.unsubscribe();
		};
	});

	// Frame a newly loaded route; the altitude panel covers the bottom of the map on desktop.
	$effect(() => {
		const instance = map;
		const coords = route?.coordinates;
		if (!instance || !coords?.length) return;
		let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
		for (const [x, y] of coords) {
			[minX, minY] = [Math.min(minX, x), Math.min(minY, y)];
			[maxX, maxY] = [Math.max(maxX, x), Math.max(maxY, y)];
		}
		const bottom = Math.min(overlayHeight + 40, instance.getContainer().clientHeight * 0.6);
		instance.fitBounds(
			[
				[minX, minY],
				[maxX, maxY]
			],
			{ padding: { top: 96, bottom, left: 42, right: 60 }, duration: 600, maxZoom: 13 }
		);
	});

	// Hovering the route on the map moves the altitude chart's cursor (and back, via the marker).
	$effect(() => {
		const instance = map;
		const coords = route?.coordinates;
		if (!instance || !coords?.length || !checker.profile) return;
		let fromMap = false;
		const move = instance.on('mousemove', (event) => {
			const { lng, lat } = event.lngLat;
			const kx = Math.cos((lat * Math.PI) / 180);
			let best = 0;
			let bestD = Infinity;
			for (let i = 0; i < coords.length; i++) {
				const d = ((coords[i][0] - lng) * kx) ** 2 + (coords[i][1] - lat) ** 2;
				if (d < bestD) [best, bestD] = [i, d];
			}
			const px = instance.project(coords[best]);
			if (Math.hypot(px.x - event.point.x, px.y - event.point.y) <= 14) {
				fromMap = true;
				checker.hoverIndex = best;
			} else if (fromMap) {
				fromMap = false;
				checker.hoverIndex = null;
			}
		});
		return () => move.unsubscribe();
	});

	const summit = $derived(checker.profile && route?.coordinates[checker.profile.highestIndex]);
	const hoverPoint = $derived(
		route && checker.hoverIndex !== null ? route.coordinates[checker.hoverIndex] : null
	);

	// Each style update can fire styledata again, so only change values that differ.
	function styleMap() {
		if (!map) return;
		// The island fits at zoom 7 on phones. CARTO hides towns until zoom 8.
		const towns = map.getLayer('place_town');
		if (towns && towns.minzoom > 7) map.setLayerZoomRange(towns.id, 7, towns.maxzoom);

		if ($theme !== 'light') return;
		for (const [layer, property, color] of [
			['background', 'background-color', '#f7f2e0'],
			['water', 'fill-color', '#aac9db'],
			['water_shadow', 'fill-color', '#99bbd0'],
			['landcover', 'fill-color', '#c7d7b4'],
			['landuse_residential', 'fill-color', '#e4dac3'],
			['place_town', 'text-color', '#253742'],
			['place_villages', 'text-color', '#253742']
		]) {
			if (map.getLayer(layer) && map.getPaintProperty(layer, property) !== color) {
				map.setPaintProperty(layer, property, color);
			}
		}
	}
</script>

<Map bind:map options={{ bounds, fitBoundsOptions }} onstyleloaded={styleMap}>
	<div
		class="pointer-events-none absolute top-3 left-3 z-10 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-x-4 gap-y-1.5 rounded-[10px] bg-card px-3 py-2 text-[11px] font-semibold text-card-foreground shadow-sm md:top-5 md:left-5 md:max-w-[calc(100%-8rem)] md:px-4 md:py-2.5 md:text-xs"
	>
		{#each legend as { icon: Icon, color, label } (color)}
			<span class="flex items-center gap-1.5">
				<Icon class="size-4" {color} strokeWidth={3} />
				{label()}
			</span>
		{:else}
			{m.home_no_closures()}
		{/each}
		{#if route}
			<span class="flex items-center gap-1.5">
				<Route class="size-4" color={routeColor} />
				{m.legend_your_route()}
			</span>
		{/if}
	</div>
	{#if route}
		<MapRoute
			coordinates={route.coordinates}
			color={routeColor}
			width={5}
			opacity={0.95}
			interactive={false}
		/>
	{/if}
	{#each visible as incident (incident.id)}
		{@const isAffected = checker.affectedIds.has(incident.id)}
		{@const { color, icon: Icon, description } = statusFor(incident)}
		{#each incident.coordinates as line, i (i)}
			<MapRoute
				coordinates={line}
				{color}
				width={isAffected ? 6 : 4}
				opacity={checker.track && !isAffected ? 0.35 : 0.85}
				interactive={false}
			/>
		{/each}

		{@const anchor = incident.location ?? incident.coordinates[0]?.[0]}
		{#if anchor}
			<MapMarker longitude={anchor[0]} latitude={anchor[1]}>
				<MarkerContent>
					<button
						type="button"
						class="flex cursor-pointer items-center gap-1 rounded-lg border-2 border-white px-1.5 py-1 font-sans text-[10px] leading-none font-semibold text-white shadow-md md:px-2 md:text-[11px]"
						style:background-color={color}
						aria-label={incident.roadName + ' · ' + description()}
					>
						<Icon class="size-3.5" strokeWidth={2.5} />
						{incident.roadName}
					</button>
				</MarkerContent>
				<MarkerTooltip
					class="max-w-[min(20rem,85vw)] bg-card p-3 text-left whitespace-normal text-card-foreground"
				>
					<div class="flex flex-col gap-1">
						<div class="flex flex-wrap items-center gap-1.5">
							<Icon class="size-4" {color} />
							<strong>{incident.roadName}</strong>
							<span>{incident.type} · {description()}</span>
							{#if incident.onlyClosedOnWeekDays}
								<span>· {m.tooltip_weekdays_only()}</span>
							{/if}
						</div>
						<div class="text-[11px] text-muted-foreground">
							{fmtDate(incident.startDate)} → {fmtDate(incident.endDate)}
						</div>
						<IncidentNote
							note={incident.noteId ? notes[incident.noteId] : undefined}
							class="text-[11px] leading-snug"
						/>
						<div class="text-[10px] text-muted-foreground">
							{m.tooltip_via({ provider: incident.providerName })}
						</div>
					</div>
				</MarkerTooltip>
			</MapMarker>
		{/if}
	{/each}
	{#if route && checker.selectedTrack}
		{@const start = route.coordinates[0]}
		<MapMarker longitude={start[0]} latitude={start[1]}>
			<MarkerContent class="pointer-events-none">
				<span
					class="block size-3.5 rounded-full border-[3px] bg-white shadow-md"
					style:border-color={routeColor}
				></span>
			</MarkerContent>
		</MapMarker>
		{#if summit && checker.profile}
			<MapMarker longitude={summit[0]} latitude={summit[1]} anchor="bottom">
				<MarkerContent class="pointer-events-none flex flex-col items-center">
					<span
						class="flex items-center gap-1 rounded-md bg-foreground px-2 py-1 text-[11px] font-semibold whitespace-nowrap text-background shadow"
					>
						<Mountain class="size-3.5" />{formatWhole(checker.profile.maxM)} m
					</span>
					<span
						class="size-0 border-x-[5px] border-t-[6px] border-x-transparent border-t-foreground"
					></span>
				</MarkerContent>
			</MapMarker>
		{/if}
	{/if}
	{#if hoverPoint}
		<MapMarker longitude={hoverPoint[0]} latitude={hoverPoint[1]}>
			<MarkerContent>
				<span
					class="block size-4 rounded-full border-[3px] border-white shadow-md"
					style:background-color={routeColor}
				></span>
			</MarkerContent>
		</MapMarker>
	{/if}
	<MapControls showFullscreen class="md:right-5" />
</Map>
