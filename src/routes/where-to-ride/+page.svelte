<script lang="ts">
	import ContentPage from '$lib/components/content-page.svelte';
	import DayWeather from '$lib/components/day-weather.svelte';
	import TrackList from '$lib/components/track-list.svelte';
	import MapIcon from '@lucide/svelte/icons/map';
	import { famousRoute } from '$lib/famous-routes';
	import { regionById, regionName } from '$lib/regions';
	import { pickReason } from '$lib/pick-reason';
	import { ZONE } from '$lib/weather';
	import { pageHref } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { DateTime } from 'luxon';
	import Trophy from '@lucide/svelte/icons/trophy';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const day = $derived(
		DateTime.fromISO(data.date, { zone: ZONE }).setLocale(getLocale()).toFormat('cccc d LLLL')
	);
	const best = $derived(data.regions.find((r) => r.summary && !r.blocked));
	const rideable = $derived(
		data.routes
			.filter((pick) => !pick.blocked && pick.summary)
			.map((pick) => ({
				...famousRoute(pick.slug)!,
				note: pickReason(pick.summary, pick.incidents, pick.blocked)
			}))
	);

	const list = $derived({
		'@type': 'ItemList',
		name: m.where_heading({ day }),
		itemListElement: data.regions.map((r, i) => ({
			'@type': 'ListItem',
			position: i + 1,
			name: regionName(regionById(r.regionId)!)
		}))
	});
</script>

<ContentPage
	title={m.where_meta_title()}
	description={m.where_meta_description()}
	heading={m.where_heading({ day })}
	lead={m.where_lead()}
	crumbs={[{ label: m.nav_where_to_ride() }]}
	jsonLd={[list]}
>
	<nav class="flex gap-2 pb-6 text-sm" aria-label={m.where_day_nav()}>
		<a
			href={pageHref('/where-to-ride')}
			aria-current={!data.isTomorrow ? 'page' : undefined}
			class={['rounded-full border px-3 py-1', !data.isTomorrow && 'bg-foreground text-background']}
			>{m.where_today()}</a
		>
		<a
			href="{pageHref('/where-to-ride')}?day=tomorrow"
			aria-current={data.isTomorrow ? 'page' : undefined}
			class={['rounded-full border px-3 py-1', data.isTomorrow && 'bg-foreground text-background']}
			>{m.where_tomorrow()}</a
		>
	</nav>

	{#if best}
		{@const region = regionById(best.regionId)!}
		<section class="mb-8 flex flex-col gap-2 rounded-[10px] border p-4">
			<p class="flex items-center gap-2 text-sm font-medium text-muted-foreground">
				<Trophy class="size-4" aria-hidden="true" />{m.where_best()}
			</p>
			<a
				href={pageHref('/regions/[id]', { id: region.id })}
				class="text-2xl font-semibold tracking-tight hover:underline">{regionName(region)}</a
			>
			<p class="text-sm">{pickReason(best.summary, best.incidents, best.blocked)}</p>
			{#if best.summary}
				<p class="text-sm text-muted-foreground">
					{best.spotName}: <DayWeather summary={best.summary} />
				</p>
			{/if}
		</section>
	{:else}
		<p class="pb-8 text-sm text-muted-foreground">{m.where_none()}</p>
	{/if}

	{#if data.routes.length}
		<section class="flex flex-col gap-3 pb-8">
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<h2 class="text-xl font-semibold tracking-tight">{m.where_routes_heading()}</h2>
				<a href={pageHref('/routes')} class="text-sm font-semibold underline underline-offset-2"
					>{m.famous_routes_all()}</a
				>
			</div>
			{#if rideable.length}
				<TrackList tracks={rideable.slice(0, 4)} />
				{#if rideable.length > 4}
					<details>
						<summary class="cursor-pointer py-2 text-sm font-semibold hover:underline"
							>{m.see_more_routes()} ({rideable.length - 4})</summary
						>
						<TrackList tracks={rideable.slice(4)} />
					</details>
				{/if}
			{:else}
				<p class="text-sm text-muted-foreground">{m.where_routes_none()}</p>
			{/if}
		</section>
	{/if}

	<section class="flex flex-col gap-3 pb-8">
		<div class="flex flex-wrap items-baseline justify-between gap-2">
			<h2 class="text-xl font-semibold tracking-tight">{m.where_regions_heading()}</h2>
			<a
				href={pageHref('/regions')}
				class="inline-flex items-center gap-1 text-sm font-semibold hover:underline"
				><MapIcon class="size-4" />{m.region_map_link()}</a
			>
		</div>
		<ol class="flex flex-col divide-y border-y">
			{#each data.regions as r, i (r.regionId)}
				{@const region = regionById(r.regionId)!}
				<li class="flex flex-col gap-1 py-3 text-sm">
					<span class="flex items-baseline gap-2">
						<span class="w-5 text-muted-foreground tabular-nums">{i + 1}.</span>
						<a
							href={pageHref('/regions/[id]', { id: region.id })}
							class="font-semibold hover:underline">{regionName(region)}</a
						>
					</span>
					<span class="pl-7 text-muted-foreground"
						>{pickReason(r.summary, r.incidents, r.blocked)}</span
					>
					{#if r.summary}
						<span class="pl-7 text-muted-foreground"
							>{r.spotName}: <DayWeather summary={r.summary} /></span
						>
					{/if}
				</li>
			{/each}
		</ol>
	</section>

	<p class="text-xs text-muted-foreground">{m.where_method()}</p>
</ContentPage>
