<script lang="ts">
	import { page } from '$app/state';
	import ContentPage from '$lib/components/content-page.svelte';
	import TrackList from '$lib/components/track-list.svelte';
	import { CLIMBS, FAMOUS_ROUTES, START_NAME } from '$lib/famous-routes';
	import { m } from '$lib/paraglide/messages';

	const starts = Object.entries(START_NAME);
	const more = $derived(page.url.searchParams.get('more'));
	// "See more routes" on the home page links here with the town it was showing:
	// list all of that town's routes first, then the other towns and the climbs.
	const showMore = $derived(starts.some(([id]) => id === more));
	const ordered = $derived(
		showMore
			? [...starts.filter(([id]) => id === more), ...starts.filter(([id]) => id !== more)]
			: starts
	);
	const climbs = [...CLIMBS].sort((a, b) => a.name.localeCompare(b.name));
</script>

<ContentPage
	title={m.routes_meta_title()}
	description={m.routes_meta_description()}
	heading={showMore ? m.region_ride_heading() : m.routes_heading()}
	lead={showMore ? m.more_routes_lead() : m.routes_lead()}
	crumbs={[{ label: m.nav_routes() }]}
>
	{#each ordered as [id, name] (id)}
		<section class="mb-7 space-y-3">
			<h2 class="text-xl font-semibold tracking-tight">{name}</h2>
			<TrackList tracks={FAMOUS_ROUTES.filter((route) => route.start === id)} />
		</section>
	{/each}
	{#if showMore}
		<section class="mb-7 space-y-3">
			<h2 class="text-xl font-semibold tracking-tight">{m.nav_climbs()}</h2>
			<TrackList tracks={climbs} />
		</section>
	{/if}
</ContentPage>
