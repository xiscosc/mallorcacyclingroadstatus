<script lang="ts">
	import ContentPage from '$lib/components/content-page.svelte';
	import TodayChip from '$lib/components/today-chip.svelte';
	import { regionById, regionName, regionDescription } from '$lib/regions';
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<ContentPage
	title={m.regions_meta_title()}
	description={m.regions_meta_description()}
	heading={m.regions_heading()}
	lead={m.regions_lead()}
	crumbs={[{ label: m.nav_regions() }]}
>
	<ul class="flex flex-col divide-y border-y">
		{#each data.regions as r (r.id)}
			{@const region = regionById(r.id)!}
			<li>
				<a href={resolve('/regions/[id]', { id: r.id })} class="group flex flex-col gap-1 py-4">
					<span class="flex items-center justify-between gap-3">
						<span class="text-lg font-semibold group-hover:underline">{regionName(region)}</span>
						<TodayChip count={r.today} clearText={m.status_clear_today()} />
					</span>
					<span class="text-sm text-muted-foreground">{regionDescription(region)}</span>
					<span class="text-xs text-muted-foreground"
						>{m.support_roads_count({ count: r.roads })}</span
					>
				</a>
			</li>
		{/each}
	</ul>
</ContentPage>
