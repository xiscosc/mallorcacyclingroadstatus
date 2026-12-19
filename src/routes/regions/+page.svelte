<script lang="ts">
	import ContentPage from '$lib/components/content-page.svelte';
	import RegionMap from '$lib/components/region-map.svelte';
	import RegionTracks from '$lib/components/region-tracks.svelte';
	import TodayChip from '$lib/components/today-chip.svelte';
	import { regionById, regionName, regionDescription } from '$lib/regions';
	import { pageHref } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import type { PageData, Snapshot } from './$types';

	let { data }: { data: PageData } = $props();
	let selected = $state('');
	export const snapshot: Snapshot<string> = {
		capture: () => selected,
		restore: (id) => (selected = id)
	};
	const current = $derived(
		data.regions.find((region) => region.id === selected) ?? data.regions[0]
	);
	const region = $derived(regionById(current.id)!);
</script>

<ContentPage
	title={m.regions_meta_title()}
	description={m.regions_meta_description()}
	heading={m.regions_heading()}
	lead={m.regions_lead()}
	crumbs={[{ label: m.nav_regions() }]}
>
	<select
		aria-label={m.nav_regions()}
		value={current.id}
		onchange={(event) => (selected = event.currentTarget.value)}
		class="mb-3 w-full rounded-lg border bg-background px-3 py-2.5 text-sm font-semibold"
	>
		{#each data.regions as entry, index (entry.id)}
			<option value={entry.id}>{index + 1}. {regionName(regionById(entry.id)!)}</option>
		{/each}
	</select>
	<RegionMap regionId={current.id} onselect={(id) => (selected = id)} />
	<a
		href={pageHref('/regions/[id]', { id: current.id })}
		class="group my-5 flex items-center gap-3 rounded-[10px] border p-4 hover:bg-muted/50"
	>
		<span class="flex flex-1 flex-col gap-1">
			<span class="flex flex-wrap items-center justify-between gap-2">
				<span class="font-semibold group-hover:underline">{regionName(region)}</span>
				<TodayChip count={current.today} clearText={m.status_clear_today()} />
			</span>
			<span class="text-sm text-muted-foreground">{regionDescription(region)}</span>
			<span class="text-xs font-medium"
				>{m.region_details()} · {m.support_roads_count({ count: current.roads })}</span
			>
		</span>
		<ChevronRight class="size-4 shrink-0" />
	</a>
	<RegionTracks regionId={current.id} />
</ContentPage>
