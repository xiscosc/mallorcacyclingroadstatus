<script lang="ts">
	import CatalogMap from '$lib/components/catalog-map.svelte';
	import ContentPage from '$lib/components/content-page.svelte';
	import StatusSummary from '$lib/components/status-summary.svelte';
	import WeatherStrip from '$lib/components/weather-strip.svelte';
	import ClimbStats from '$lib/components/climb-stats.svelte';
	import { climb, famousRoute, routeName } from '$lib/famous-routes';
	import { regionById, regionName } from '$lib/regions';
	import { pageHref } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const def = $derived(climb(data.slug)!);
	const region = $derived(regionById(def.region)!);
	const roads = $derived(def.roads.join(', '));
</script>

<ContentPage
	title={m.climb_meta_title({ climb: def.name })}
	description={m.climb_meta_description({ climb: def.name, roads })}
	heading={def.name}
	crumbs={[{ label: m.nav_climbs(), href: pageHref('/climbs') }, { label: def.name }]}
>
	{#key def.id}
		<CatalogMap id={def.id} incidents={data.incidents} notes={data.notes} />
	{/key}
	<section class="flex flex-col gap-2 pb-6">
		<h2 class="text-sm font-semibold">{roads} · {regionName(region)}</h2>
		<ClimbStats stats={def} />
	</section>
	<StatusSummary
		status={data.status}
		notes={data.notes}
		generatedAt={data.generatedAt}
		clearText={m.climb_open({ climb: def.name })}
		blockedText={m.climb_closed({ climb: def.name })}
	/>

	{#if data.days.length}
		<section class="flex flex-col gap-3 pb-8">
			<h2 class="text-xl font-semibold tracking-tight">{m.weather_heading()}</h2>
			<WeatherStrip days={data.days} place={data.spotName} />
		</section>
	{/if}

	<section class="flex flex-col gap-2 pb-8 text-sm">
		<h2 class="text-xl font-semibold tracking-tight">{m.climb_more_heading()}</h2>
		{#each data.routes as slug (slug)}
			<a
				href={pageHref('/routes/[slug]', { slug })}
				class="font-medium underline underline-offset-2">{routeName(famousRoute(slug)!)}</a
			>
		{/each}
		<a
			href={pageHref('/regions/[id]', { id: region.id })}
			class="font-medium underline underline-offset-2"
			>{m.climb_region_link({ region: regionName(region) })}</a
		>
	</section>
</ContentPage>
