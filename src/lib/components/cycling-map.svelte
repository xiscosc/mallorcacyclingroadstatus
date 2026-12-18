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
	import { isBusOnlyClosure } from '$lib/cycling-roads';
	import type { Incident, IncidentNote as Note } from '$lib/incidents';
	import type { RouteChecker } from '$lib/route-check.svelte';
	import { theme } from '$lib/theme';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import IncidentNote from '$lib/components/incident-note.svelte';
	import { DateTime } from 'luxon';
	import CircleMinus from '@lucide/svelte/icons/circle-minus';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import Lock from '@lucide/svelte/icons/lock';
	import Bus from '@lucide/svelte/icons/bus';
	import Route from '@lucide/svelte/icons/route';

	let {
		checker,
		incidents,
		notes
	}: {
		checker: RouteChecker;
		incidents: Incident[];
		notes: Record<string, Note>;
	} = $props();

	const statuses = {
		closed: {
			color: '#bf342b',
			icon: CircleMinus,
			label: m.legend_road_closed,
			description: m.tooltip_closed
		},
		restricted: {
			color: '#7843ba',
			icon: Lock,
			label: m.legend_road_restricted,
			description: m.tooltip_restricted
		},
		cuts: {
			color: '#b65309',
			icon: TriangleAlert,
			label: m.legend_road_cuts,
			description: m.tooltip_traffic_cuts
		},
		bus: {
			color: '#23754c',
			icon: Bus,
			label: m.legend_road_bus_only,
			description: m.tooltip_bus_only
		}
	};

	function statusFor(incident: Incident) {
		if (isBusOnlyClosure(incident)) return statuses.bus;
		if (incident.isClosed) return statuses.closed;
		if (incident.isRestricted) return statuses.restricted;
		return statuses.cuts;
	}

	const visible = $derived(incidents.filter(checker.onRideDate));
	const legend = $derived(
		Object.values(statuses).filter((status) => visible.some((i) => statusFor(i) === status))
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
		if (!instance) return;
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
	<MapControls showFullscreen class="md:right-5" />
</Map>
