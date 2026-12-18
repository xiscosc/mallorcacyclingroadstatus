<script lang="ts">
	import ContentPage from '$lib/components/content-page.svelte';
	import DayWeather from '$lib/components/day-weather.svelte';
	import { famousRoute, routeName } from '$lib/famous-routes';
	import { regionById, regionName } from '$lib/regions';
	import { pickReason } from '$lib/pick-reason';
	import { ZONE } from '$lib/weather';
	import { resolve } from '$app/paths';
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
	const rideable = $derived(data.routes.filter((r) => !r.blocked && r.summary));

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
			href={resolve('/where-to-ride')}
			aria-current={!data.isTomorrow ? 'page' : undefined}
			class={['rounded-full border px-3 py-1', !data.isTomorrow && 'bg-foreground text-background']}
			>{m.where_today()}</a
		>
		<a
			href="{resolve('/where-to-ride')}?day=tomorrow"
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
				href={resolve('/regions/[id]', { id: region.id })}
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

	<section class="flex flex-col gap-3 pb-8">
		<h2 class="text-xl font-semibold tracking-tight">{m.where_regions_heading()}</h2>
		<ol class="flex flex-col divide-y border-y">
			{#each data.regions as r, i (r.regionId)}
				{@const region = regionById(r.regionId)!}
				<li class="flex flex-col gap-1 py-3 text-sm">
					<span class="flex items-baseline gap-2">
						<span class="w-5 text-muted-foreground tabular-nums">{i + 1}.</span>
						<a
							href={resolve('/regions/[id]', { id: region.id })}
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

	{#if data.routes.length}
		<section class="flex flex-col gap-3 pb-8">
			<h2 class="text-xl font-semibold tracking-tight">{m.where_routes_heading()}</h2>
			<ol class="flex flex-col divide-y border-y">
				{#each rideable as r, i (r.slug)}
					<li class="flex flex-col gap-1 py-3 text-sm">
						<span class="flex items-baseline gap-2">
							<span class="w-5 text-muted-foreground tabular-nums">{i + 1}.</span>
							<a
								href={resolve('/routes/[slug]', { slug: r.slug })}
								class="font-semibold hover:underline">{routeName(famousRoute(r.slug)!)}</a
							>
						</span>
						<span class="pl-7 text-muted-foreground"
							>{pickReason(r.summary, r.incidents, r.blocked)}</span
						>
					</li>
				{:else}
					<li class="py-3 text-sm text-muted-foreground">{m.where_routes_none()}</li>
				{/each}
			</ol>
		</section>
	{/if}

	<p class="text-xs text-muted-foreground">{m.where_method()}</p>
</ContentPage>
