<script lang="ts">
	import ContentPage from '$lib/components/content-page.svelte';
	import StatusSummary from '$lib/components/status-summary.svelte';
	import WeatherStrip from '$lib/components/weather-strip.svelte';
	import CyclingMap from '$lib/components/cycling-map.svelte';
	import AltitudeVisualizer from '$lib/components/altitude-visualizer.svelte';
	import RouteWeather from '$lib/components/route-weather.svelte';
	import RideDatePicker from '$lib/components/ride-date-picker.svelte';
	import { Button } from '$lib/components/ui/button';
	import { createRouteChecker } from '$lib/route-check.svelte';
	import { famousRoute, routeName, routeDescription } from '$lib/famous-routes';
	import { regionById, regionName } from '$lib/regions';
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { onMount } from 'svelte';
	import MapIcon from '@lucide/svelte/icons/map';
	import Download from '@lucide/svelte/icons/download';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const route = $derived(famousRoute(data.slug)!);
	const name = $derived(routeName(route));
	const nf = $derived(new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 0 }));

	const incidents = $derived(
		data.incidents.filter((i) => !i.endDate || i.endDate.getTime() >= Date.now())
	);
	const checker = createRouteChecker(() => incidents);
	onMount(() => {
		checker.loadFamous(data.slug);
	});

	const trip = $derived({
		'@type': 'TouristTrip',
		name,
		description: routeDescription(route),
		touristType: 'Road cyclists',
		itinerary: {
			'@type': 'ItemList',
			itemListElement: route.roads.map((road, i) => ({
				'@type': 'ListItem',
				position: i + 1,
				name: road
			}))
		}
	});
</script>

<ContentPage
	title={m.route_meta_title({ route: name })}
	description={m.route_meta_description({
		route: name,
		km: nf.format(route.distanceM / 1000),
		gain: nf.format(route.gainM)
	})}
	heading={m.route_heading({ route: name })}
	lead={routeDescription(route)}
	crumbs={[{ label: m.nav_routes(), href: resolve('/routes') }, { label: name }]}
	jsonLd={[trip]}
>
	<dl class="flex flex-wrap gap-x-6 gap-y-1 pb-6 text-sm">
		<div class="flex gap-1">
			<dt class="text-muted-foreground">{m.climb_length()}</dt>
			<dd class="font-semibold">{nf.format(route.distanceM / 1000)} km</dd>
		</div>
		<div class="flex gap-1">
			<dt class="text-muted-foreground">{m.climb_gain()}</dt>
			<dd class="font-semibold">{nf.format(route.gainM)} m</dd>
		</div>
		<div class="flex gap-1">
			<dt class="text-muted-foreground">{m.climb_top()}</dt>
			<dd class="font-semibold">{nf.format(route.maxM)} m</dd>
		</div>
		<div class="flex gap-1">
			<dt class="text-muted-foreground">{m.route_roads()}</dt>
			<dd class="font-semibold">{route.roads.join(', ')}</dd>
		</div>
	</dl>

	<StatusSummary
		status={data.status}
		notes={data.notes}
		generatedAt={data.generatedAt}
		clearText={m.route_clear()}
		blockedText={m.route_blocked()}
	/>

	<section class="flex flex-col gap-3 pb-8">
		<div class="relative h-[24rem] overflow-hidden rounded-[10px] border">
			<CyclingMap {checker} {incidents} notes={data.notes} />
		</div>
		<AltitudeVisualizer {checker} notes={data.notes} class="border" />
		<RideDatePicker {checker} />
		<div class="flex flex-wrap gap-2">
			<Button href="{resolve('/')}?route={data.slug}" variant="outline">
				<MapIcon />{m.route_open_map()}
			</Button>
			<Button href="/routes/{data.slug}.gpx" variant="outline" download>
				<Download />{m.route_download_gpx()}
			</Button>
		</div>
	</section>

	<section class="flex flex-col gap-3 pb-8">
		<h2 class="text-xl font-semibold tracking-tight">{m.weather_heading()}</h2>
		<RouteWeather {checker} />
		<WeatherStrip days={data.days} place={data.spotName} />
	</section>

	<section class="flex flex-col gap-2 pb-4 text-sm">
		<h2 class="text-xl font-semibold tracking-tight">{m.climb_more_heading()}</h2>
		{#each route.regions as id (id)}
			<a href={resolve('/regions/[id]', { id })} class="font-medium underline underline-offset-2"
				>{regionName(regionById(id)!)}</a
			>
		{/each}
	</section>
	<p class="text-xs text-muted-foreground">{m.routes_data_credit()}</p>
</ContentPage>
