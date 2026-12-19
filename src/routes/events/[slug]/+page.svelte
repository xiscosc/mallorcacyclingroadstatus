<script lang="ts">
	import ContentPage from '$lib/components/content-page.svelte';
	import CyclingMap from '$lib/components/cycling-map.svelte';
	import StatusSummary from '$lib/components/status-summary.svelte';
	import { EVENT_ABOUT, EVENT_KIND, eventWhen, eventYear, nextStart, raceEvent } from '$lib/events';
	import { createRouteChecker } from '$lib/route-check.svelte';
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const def = $derived(raceEvent(data.slug)!);
	const year = $derived(eventYear(def));
	const incidents = $derived([...data.status.today, ...data.status.upcoming]);
	const checker = createRouteChecker(() => incidents);
	const roads = $derived([...new Set(incidents.map((i) => i.roadName))].sort());

	// Only once a date is published: Google drops events without a start date.
	const jsonLd = $derived.by(() => {
		const start = nextStart(def);
		if (!start) return [];
		return [
			{
				'@type': 'SportsEvent',
				name: `${def.name} ${start.year}`,
				startDate: def.next!.start,
				...(def.next!.end ? { endDate: def.next!.end } : {}),
				eventStatus: 'https://schema.org/EventScheduled',
				eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
				location: {
					'@type': 'Place',
					name: 'Mallorca',
					address: {
						'@type': 'PostalAddress',
						addressRegion: 'Balearic Islands',
						addressCountry: 'ES'
					}
				},
				url: def.website
			}
		];
	});
</script>

<ContentPage
	title={m.event_meta_title({ event: def.name, year })}
	description={m.event_meta_description({ event: def.name, year })}
	heading={m.event_heading({ event: def.name, year })}
	lead={`${EVENT_KIND[def.kind]()} · ${eventWhen(def, getLocale())}`}
	crumbs={[{ label: m.nav_events(), href: resolve('/events') }, { label: def.name }]}
	{jsonLd}
>
	{#if incidents.length}
		<div class="relative mb-6 h-[clamp(18rem,42svh,26rem)] overflow-hidden rounded-[10px] border">
			<CyclingMap {checker} {incidents} notes={data.notes} />
		</div>
		<StatusSummary
			status={data.status}
			notes={data.notes}
			generatedAt={data.generatedAt}
			clearText={m.event_clear_today({ event: def.name })}
			blockedText={m.event_closed_today({ event: def.name })}
			upcomingText={m.event_upcoming()}
		/>
	{:else}
		<section class="flex flex-col gap-2 pb-8">
			<p role="status" class="text-lg font-semibold">{m.event_none({ event: def.name })}</p>
			<p class="text-sm text-muted-foreground">{m.event_none_detail()}</p>
		</section>
	{/if}

	<section class="flex flex-col gap-2 pb-8">
		<h2 class="text-xl font-semibold tracking-tight">{m.event_about_heading()}</h2>
		<p class="leading-relaxed">{EVENT_ABOUT[def.slug]()}</p>
	</section>

	<section class="flex flex-col gap-4 pb-8">
		<h2 class="text-xl font-semibold tracking-tight">{m.event_faq_heading()}</h2>
		<div>
			<h3 class="font-semibold">{m.event_faq_roads_q({ event: def.name })}</h3>
			<p class="mt-1 leading-relaxed text-muted-foreground">
				{roads.length ? m.event_faq_roads_a({ roads: roads.join(', ') }) : m.event_faq_roads_none()}
			</p>
		</div>
		<div>
			<h3 class="font-semibold">{m.event_faq_published_q({ event: def.name })}</h3>
			<p class="mt-1 leading-relaxed text-muted-foreground">{m.event_faq_published_a()}</p>
		</div>
		<div>
			<h3 class="font-semibold">{m.event_faq_ride_q()}</h3>
			<p class="mt-1 leading-relaxed text-muted-foreground">{m.event_faq_ride_a()}</p>
			<a
				href={resolve('/')}
				class="mt-1 inline-block text-sm font-medium underline underline-offset-2"
				>{m.event_faq_ride_link()}</a
			>
		</div>
	</section>

	<section class="flex flex-col gap-2 pb-8 text-sm">
		<a
			href={def.website}
			target="_blank"
			rel="noopener"
			class="inline-flex items-center gap-1 font-medium underline underline-offset-2"
			>{m.event_website({ event: def.name })}<ExternalLink class="size-3.5" /></a
		>
		<a href={resolve('/events')} class="font-medium underline underline-offset-2"
			>{m.event_all_link()}</a
		>
	</section>
</ContentPage>
