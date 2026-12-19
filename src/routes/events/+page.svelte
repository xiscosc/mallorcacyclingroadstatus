<script lang="ts">
	import ContentPage from '$lib/components/content-page.svelte';
	import IncidentList from '$lib/components/incident-list.svelte';
	import { EVENT_KIND, eventWhen, raceEvent } from '$lib/events';
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<ContentPage
	title={m.events_meta_title()}
	description={m.events_meta_description()}
	heading={m.events_heading()}
	lead={m.events_lead()}
	crumbs={[{ label: m.nav_events() }]}
>
	<ul class="flex flex-col gap-3 pb-8">
		{#each data.events as entry (entry.slug)}
			{@const def = raceEvent(entry.slug)!}
			{@const published = entry.today + entry.upcoming}
			<li>
				<a
					href={resolve('/events/[slug]', { slug: entry.slug })}
					class="group flex items-center gap-3 rounded-[10px] border p-4 hover:bg-muted/50"
				>
					<span class="flex flex-1 flex-col gap-1">
						<span class="flex flex-wrap items-center justify-between gap-2">
							<span class="font-semibold group-hover:underline">{def.name}</span>
							{#if published}
								<span
									class="inline-flex items-center gap-1 text-sm font-medium text-[#a34412] dark:text-amber-200"
								>
									<TriangleAlert class="size-4" />{m.events_published({ count: published })}
								</span>
							{:else}
								<span class="text-sm text-muted-foreground">{m.events_none_published()}</span>
							{/if}
						</span>
						<span class="text-sm text-muted-foreground"
							>{EVENT_KIND[def.kind]()} · {eventWhen(def, getLocale())}</span
						>
					</span>
					<ChevronRight class="size-4 shrink-0" />
				</a>
			</li>
		{/each}
	</ul>

	{#if data.others.length}
		<section class="flex flex-col gap-3 pb-8">
			<h2 class="text-xl font-semibold tracking-tight">{m.events_other_heading()}</h2>
			<p class="text-sm text-muted-foreground">{m.events_other_lead()}</p>
			{#each data.others as other (other.name)}
				<h3 class="pt-2 font-semibold">{other.name}</h3>
				<IncidentList incidents={other.incidents} notes={data.notes} />
			{/each}
		</section>
	{/if}
	<p class="text-xs text-muted-foreground">{m.status_source()}</p>
</ContentPage>
