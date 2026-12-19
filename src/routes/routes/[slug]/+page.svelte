<script lang="ts">
	import { formatWhole } from '$lib/format';
	import ContentPage from '$lib/components/content-page.svelte';
	import StatusSummary from '$lib/components/status-summary.svelte';
	import WeatherStrip from '$lib/components/weather-strip.svelte';
	import CatalogMap from '$lib/components/catalog-map.svelte';
	import { famousRoute, routeName, routeDescription } from '$lib/famous-routes';
	import { regionById, regionName } from '$lib/regions';
	import { pageHref } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const route = $derived(famousRoute(data.slug)!);
	const name = $derived(routeName(route));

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
		km: formatWhole(route.distanceM / 1000),
		gain: formatWhole(route.gainM)
	})}
	heading={name}
	crumbs={[{ label: m.nav_routes(), href: pageHref('/routes') }, { label: name }]}
	jsonLd={[trip]}
>
	{#key route.id}
		<CatalogMap id={route.id} incidents={data.incidents} notes={data.notes} />
	{/key}
	<p class="pb-4 text-sm">{routeDescription(route)} · {route.roads.join(', ')}</p>

	<StatusSummary
		status={data.status}
		notes={data.notes}
		generatedAt={data.generatedAt}
		clearText={m.route_clear()}
		blockedText={m.route_blocked()}
	/>

	<section class="flex flex-col gap-3 pb-8">
		<h2 class="text-xl font-semibold tracking-tight">{m.weather_heading()}</h2>
		<WeatherStrip days={data.days} place={data.spotName} />
	</section>

	<section class="flex flex-col gap-2 pb-4 text-sm">
		<h2 class="text-xl font-semibold tracking-tight">{m.climb_more_heading()}</h2>
		{#each route.regions as id (id)}
			<a href={pageHref('/regions/[id]', { id })} class="font-medium underline underline-offset-2"
				>{regionName(regionById(id)!)}</a
			>
		{/each}
	</section>
</ContentPage>
