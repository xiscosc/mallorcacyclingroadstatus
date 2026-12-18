<script lang="ts">
	import ContentPage from '$lib/components/content-page.svelte';
	import { regionById, regionName, regionDescription } from '$lib/regions';
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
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
						{#if r.today}
							<span
								class="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-[#a34412] dark:text-amber-200"
							>
								<TriangleAlert class="size-4" />{m.status_incidents_today({ count: r.today })}
							</span>
						{:else}
							<span
								class="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-[#206743] dark:text-emerald-300"
							>
								<CircleCheck class="size-4" />{m.status_clear_today()}
							</span>
						{/if}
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
