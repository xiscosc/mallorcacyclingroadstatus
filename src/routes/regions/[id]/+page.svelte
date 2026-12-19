<script lang="ts">
	import ContentPage from '$lib/components/content-page.svelte';
	import StatusSummary from '$lib/components/status-summary.svelte';
	import WeatherStrip from '$lib/components/weather-strip.svelte';
	import { Badge } from '$lib/components/ui/badge';
	import { regionById, regionName, regionDescription } from '$lib/regions';
	import RegionMap from '$lib/components/region-map.svelte';
	import RegionTracks from '$lib/components/region-tracks.svelte';
	import { pageHref } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const region = $derived(regionById(data.regionId)!);
	const name = $derived(regionName(region));
</script>

<ContentPage
	title={m.region_meta_title({ region: name })}
	description={m.region_meta_description({ region: name, roads: data.roads.length })}
	heading={name}
	lead={regionDescription(region)}
	crumbs={[{ label: m.nav_regions(), href: pageHref('/regions') }, { label: name }]}
>
	<div class="mb-6">
		{#key region.id}
			<RegionMap regionId={region.id} />
		{/key}
	</div>
	<RegionTracks regionId={region.id} />
	<StatusSummary
		status={data.status}
		notes={data.notes}
		generatedAt={data.generatedAt}
		clearText={m.region_clear({ region: name })}
		blockedText={m.region_blocked({ region: name })}
	/>

	{#if data.days.length}
		<section class="flex flex-col gap-3 pb-8">
			<h2 class="text-xl font-semibold tracking-tight">{m.weather_heading()}</h2>
			<WeatherStrip days={data.days} place={data.spotName} />
		</section>
	{/if}

	<section class="flex flex-col gap-3 pb-8">
		<h2 class="text-xl font-semibold tracking-tight">{m.region_roads_heading()}</h2>
		<div class="flex flex-wrap gap-1.5">
			{#each data.roads as road (road)}
				<Badge variant="secondary" class="font-mono">{road}</Badge>
			{/each}
		</div>
	</section>
</ContentPage>
