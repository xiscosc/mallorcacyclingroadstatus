<script lang="ts">
	import ContentPage from '$lib/components/content-page.svelte';
	import TodayChip from '$lib/components/today-chip.svelte';
	import ClimbStats from '$lib/components/climb-stats.svelte';
	import { climb } from '$lib/famous-routes';
	import { regionById, regionName } from '$lib/regions';
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<ContentPage
	title={m.climbs_meta_title()}
	description={m.climbs_meta_description()}
	heading={m.climbs_heading()}
	lead={m.climbs_lead()}
	crumbs={[{ label: m.nav_climbs() }]}
>
	<ul class="flex flex-col divide-y border-y">
		{#each data.climbs as c (c.slug)}
			{@const def = climb(c.slug)!}
			<li>
				<a
					href={resolve('/climbs/[slug]', { slug: c.slug })}
					class="group flex flex-col gap-1 py-4"
				>
					<span class="flex items-center justify-between gap-3">
						<span class="text-lg font-semibold group-hover:underline">{def.name}</span>
						<TodayChip count={c.today} clearText={m.status_open_today()} />
					</span>
					<span class="text-sm text-muted-foreground">
						{def.roads.join(', ')} · {regionName(regionById(def.region)!)}
					</span>
					{#if def.stats}<ClimbStats stats={def.stats} />{/if}
				</a>
			</li>
		{/each}
	</ul>
</ContentPage>
