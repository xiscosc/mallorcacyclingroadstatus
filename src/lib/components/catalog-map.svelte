<script lang="ts">
	import { pageHref } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import { hasEnded, type Incident, type IncidentNote } from '$lib/incidents';
	import { onMount } from 'svelte';
	import { createRouteChecker } from '$lib/route-check.svelte';
	import CyclingMap from './cycling-map.svelte';
	import AltitudeVisualizer from './altitude-visualizer.svelte';
	import RideDatePicker from './ride-date-picker.svelte';
	import RouteWeather from './route-weather.svelte';
	import { Button } from './ui/button';
	import MapIcon from '@lucide/svelte/icons/map';
	import Download from '@lucide/svelte/icons/download';

	let {
		id,
		incidents,
		notes
	}: {
		id: string;
		incidents: Incident[];
		notes: Record<string, IncidentNote>;
	} = $props();

	const current = $derived(incidents.filter((incident) => !hasEnded(incident)));
	const checker = createRouteChecker(() => current);
	onMount(() => {
		void checker.loadFamous(id);
	});
</script>

<section class="flex flex-col gap-3 pb-6">
	<div class="relative h-[clamp(18rem,42svh,26rem)] overflow-hidden rounded-[10px] border">
		<CyclingMap {checker} incidents={current} {notes} />
	</div>
	{#if checker.error}
		<p role="alert" class="text-sm text-destructive">{checker.error}</p>
	{:else}
		<AltitudeVisualizer {checker} {notes} class="border" />
	{/if}
	<div class="flex flex-wrap gap-2">
		<Button href="{pageHref('/')}?route={id}" variant="outline">
			<MapIcon />{m.route_open_map()}
		</Button>
		<Button href="/routes/{id}.gpx" variant="outline" download>
			<Download />{m.route_download_gpx()}
		</Button>
	</div>
	<RideDatePicker {checker} />
	<RouteWeather {checker} />
	<p class="text-xs text-muted-foreground">{m.routes_data_credit()}</p>
</section>
