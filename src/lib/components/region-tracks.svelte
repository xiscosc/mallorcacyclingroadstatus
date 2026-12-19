<script lang="ts">
	import { CLIMBS, FAMOUS_ROUTES } from '$lib/famous-routes';
	import TrackList from './track-list.svelte';
	import { m } from '$lib/paraglide/messages';
	import { pageHref } from '$lib/paths';

	let { regionId }: { regionId: string } = $props();
	const routes = $derived(FAMOUS_ROUTES.filter((route) => route.regions.includes(regionId)));
	const climbs = $derived(CLIMBS.filter((climb) => climb.region === regionId));
</script>

{#if routes.length || climbs.length}
	{#each [{ label: m.nav_routes(), tracks: routes }, { label: m.nav_climbs(), tracks: climbs }] as group (group.label)}
		{#if group.tracks.length}
			<section class="mb-6 space-y-3">
				<h2 class="text-xl font-semibold tracking-tight">{group.label}</h2>
				<TrackList tracks={group.tracks} />
			</section>
		{/if}
	{/each}
{:else}
	<p class="mb-6 text-sm text-muted-foreground">
		{m.region_no_tracks()}
		<a href={pageHref('/routes')} class="font-semibold underline underline-offset-2"
			>{m.famous_routes_all()}</a
		>
	</p>
{/if}
