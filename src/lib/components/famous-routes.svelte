<script lang="ts">
	import { pageHref } from '$lib/paths';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import TrackSummary from './track-summary.svelte';
	import {
		CLIMBS,
		FAMOUS_ROUTES,
		HOME_STARTS,
		START_NAME,
		trackName,
		type CatalogTrack,
		type RouteStart
	} from '$lib/famous-routes';
	import { m } from '$lib/paraglide/messages';
	import Mountain from '@lucide/svelte/icons/mountain';

	let {
		selected,
		busy,
		onselect,
		group = $bindable('palma')
	}: {
		selected: CatalogTrack | null;
		busy: boolean;
		onselect: (id: string) => void;
		group?: RouteStart | 'climbs';
	} = $props();

	/** The rest are on /routes and /climbs, behind "See more routes" and "See all climbs". */
	const HOME_ROUTES_PER_START = 4;
	const HOME_CLIMBS = 5;
	// A route opened from a link may start outside the home tabs: show its tab too.
	const starts = $derived(
		group === 'climbs' || HOME_STARTS.includes(group) ? HOME_STARTS : [...HOME_STARTS, group]
	);
	const tracks = $derived(
		group === 'climbs'
			? CLIMBS.slice(0, HOME_CLIMBS)
			: FAMOUS_ROUTES.filter((track) => track.start === group).slice(0, HOME_ROUTES_PER_START)
	);
	const buttonClass =
		'flex-1 rounded-md py-2 text-xs font-medium text-muted-foreground hover:text-foreground aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-foreground aria-pressed:shadow-sm';
</script>

<section aria-label={m.region_ride_heading()}>
	<div class="mb-2 flex items-center justify-between gap-2">
		<h2 class="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
			{m.famous_routes_title()}
		</h2>
		<button
			type="button"
			class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground"
			aria-pressed={group === 'climbs'}
			onclick={() => (group = group === 'climbs' ? 'palma' : 'climbs')}
		>
			<Mountain class="size-3.5" />{m.nav_climbs()}
		</button>
	</div>
	<div class="mb-1 flex rounded-lg bg-muted p-1">
		{#each starts as start (start)}
			<button
				type="button"
				class={buttonClass}
				aria-pressed={group === start}
				onclick={() => (group = start)}>{START_NAME[start]}</button
			>
		{/each}
	</div>
	<ul class="divide-y border-b">
		{#each tracks as track (track.id)}
			<li>
				<button
					type="button"
					class="flex w-full items-center gap-3 rounded-md px-1 py-3 text-left hover:bg-muted/60 disabled:opacity-60 aria-pressed:bg-muted"
					disabled={busy}
					aria-pressed={selected?.id === track.id}
					onclick={() => onselect(track.id)}
					aria-label={m.famous_routes_check({ route: trackName(track) })}
				>
					<TrackSummary {track} compact />
				</button>
			</li>
		{/each}
	</ul>
	<a
		href={group === 'climbs' ? pageHref('/climbs') : `${pageHref('/routes')}?more=${group}`}
		class="flex items-center justify-between gap-2 px-1 py-3 text-[13px] font-semibold hover:underline"
	>
		{group === 'climbs' ? m.see_all_climbs() : m.see_more_routes()}
		<ArrowRight class="size-4" aria-hidden="true" />
	</a>
</section>
