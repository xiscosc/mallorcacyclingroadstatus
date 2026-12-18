<script lang="ts">
	import ContentPage from '$lib/components/content-page.svelte';
	import StatusSummary from '$lib/components/status-summary.svelte';
	import WeatherStrip from '$lib/components/weather-strip.svelte';
	import { Badge } from '$lib/components/ui/badge';
	import { regionById, regionName, regionDescription } from '$lib/regions';
	import { famousRoute, climb, routeName } from '$lib/famous-routes';
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const region = $derived(regionById(data.regionId)!);
	const name = $derived(regionName(region));
</script>

<ContentPage
	title={m.region_meta_title({ region: name })}
	description={m.region_meta_description({ region: name, roads: data.roads.length })}
	heading={m.region_heading({ region: name })}
	lead={regionDescription(region)}
	crumbs={[{ label: m.nav_regions(), href: resolve('/regions') }, { label: name }]}
>
	<StatusSummary
		status={data.status}
		notes={data.notes}
		generatedAt={data.generatedAt}
		clearText={m.region_clear({ region: name })}
		blockedText={m.region_blocked({ region: name })}
	/>

	<section class="flex flex-col gap-3 pb-8">
		<h2 class="text-xl font-semibold tracking-tight">{m.region_roads_heading()}</h2>
		<div class="flex flex-wrap gap-1.5">
			{#each data.roads as road (road)}
				<Badge variant="secondary" class="font-mono">{road}</Badge>
			{/each}
		</div>
	</section>

	{#if data.days.length}
		<section class="flex flex-col gap-3 pb-8">
			<h2 class="text-xl font-semibold tracking-tight">{m.weather_heading()}</h2>
			<WeatherStrip days={data.days} place={data.spotName} />
		</section>
	{/if}

	{#if data.routes.length || data.climbs.length}
		<section class="flex flex-col gap-3 pb-8">
			<h2 class="text-xl font-semibold tracking-tight">{m.region_ride_heading()}</h2>
			<ul class="flex flex-col gap-1.5 text-sm">
				{#each data.routes as slug (slug)}
					<li>
						<a
							href={resolve('/routes/[slug]', { slug })}
							class="font-medium underline underline-offset-2">{routeName(famousRoute(slug)!)}</a
						>
					</li>
				{/each}
				{#each data.climbs as slug (slug)}
					<li>
						<a
							href={resolve('/climbs/[slug]', { slug })}
							class="font-medium underline underline-offset-2">{climb(slug)!.name}</a
						>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</ContentPage>
