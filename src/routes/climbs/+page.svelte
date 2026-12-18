<script lang="ts">
	import ContentPage from '$lib/components/content-page.svelte';
	import TrackList from '$lib/components/track-list.svelte';
	import { CLIMBS } from '$lib/famous-routes';
	import { m } from '$lib/paraglide/messages';
</script>

<ContentPage
	title={m.climbs_meta_title()}
	description={m.climbs_meta_description()}
	heading={m.climbs_heading()}
	lead={m.climbs_lead()}
	crumbs={[{ label: m.nav_climbs() }]}
>
	<TrackList tracks={CLIMBS} />
</ContentPage>
