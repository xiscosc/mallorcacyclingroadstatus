<script lang="ts">
	import ContentPage from '$lib/components/content-page.svelte';
	import ClimbStats from '$lib/components/climb-stats.svelte';
	import { climb } from '$lib/famous-routes';
	import { regionById, regionName } from '$lib/regions';
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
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
						{#if c.today}
							<span
								class="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-[#a34412] dark:text-amber-200"
							>
								<TriangleAlert class="size-4" />{m.status_incidents_today({ count: c.today })}
							</span>
						{:else}
							<span
								class="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-[#206743] dark:text-emerald-300"
							>
								<CircleCheck class="size-4" />{m.status_open_today()}
							</span>
						{/if}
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
