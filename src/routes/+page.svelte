<script lang="ts">
	import CyclingMap from '$lib/components/cycling-map.svelte';
	import SiteHeader from '$lib/components/site-header.svelte';
	import IslandLinks from '$lib/components/island-links.svelte';
	import CookieConsent from '$lib/components/cookie-consent.svelte';
	import { createRouteChecker } from '$lib/route-check.svelte';
	import RouteCheckMenu from '$lib/components/route-check-menu.svelte';
	import RouteCheckBanner from '$lib/components/route-check-banner.svelte';
	import AltitudeVisualizer from '$lib/components/altitude-visualizer.svelte';
	import TodayWeather from '$lib/components/today-weather.svelte';
	import FamousRoutes from '$lib/components/famous-routes.svelte';
	import { DateTime } from 'luxon';
	import { getLocale } from '$lib/paraglide/runtime';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import type { StoredShare } from '$lib/share';
	import { m } from '$lib/paraglide/messages';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import Coffee from '@lucide/svelte/icons/coffee';
	import type { PageData } from './$types';

	// `shared` comes from `/share/[id]`: the saved route, or null once it has expired.
	let { data }: { data: PageData & { shared?: StoredShare | null } } = $props();

	const incidents = $derived.by(() => {
		const now = Date.now();
		return data.incidents.filter((i) => !i.endDate || i.endDate.getTime() >= now);
	});

	const checker = createRouteChecker(() => incidents);
	let altitudeOpen = $state(true);

	// A share link carries the route in its params: check it against today's incidents.
	// `?route=<slug>` (from a famous route's page) opens that route.
	onMount(() => {
		if (isShare) checker.loadShared(data.shared ?? null);
		else if (page.url.searchParams.get('route'))
			checker.loadFamous(page.url.searchParams.get('route')!);
	});

	const fmtUpdatedAt = (iso: string) =>
		DateTime.fromISO(iso).setZone('Europe/Madrid').setLocale(getLocale()).toFormat('dd LLL HH:mm');

	// Every shared route gets the same "route check" preview; the landing keeps the generic one.
	const isShare = $derived(page.route.id === '/share/[id]');
	const pageTitle = $derived(isShare ? m.share_meta_title() : m.page_title());
	const pageDescription = $derived(isShare ? m.share_meta_description() : m.page_description());
</script>

<svelte:head>
	<title>{pageTitle}</title>
	<meta name="description" content={pageDescription} />
	{#if isShare}<meta name="robots" content="noindex" />{/if}
	<meta property="og:title" content={pageTitle} />
	<meta property="og:description" content={pageDescription} />
	<meta name="twitter:title" content={pageTitle} />
	<meta name="twitter:description" content={pageDescription} />
</svelte:head>

<main class="relative flex flex-1 flex-col bg-[#aac9db] md:min-h-0 md:flex-row dark:bg-background">
	<aside
		class="contents md:flex md:w-[clamp(19rem,31vw,22rem)] md:shrink-0 md:flex-col md:overflow-y-auto md:bg-background md:px-6"
	>
		<SiteHeader />

		<div
			class="order-last flex flex-1 flex-col gap-5 rounded-t-2xl bg-background px-4 pt-4 pb-3 md:gap-6 md:rounded-none md:px-0 md:pt-6 md:pb-5"
		>
			<RouteCheckMenu
				{checker}
				turnstileSiteKey={data.turnstileSiteKey}
				stravaToken={data.stravaToken}
				stravaAthleteId={data.stravaAthleteId}
			/>
			{#if !checker.track && !checker.isProcessing && !isShare}
				<FamousRoutes {checker} {incidents} />
			{/if}
			<RouteCheckBanner
				{checker}
				notes={data.notes}
				turnstileSiteKey={data.turnstileSiteKey}
				bind:altitudeOpen
			/>
			<div class="mt-auto">
				<TodayWeather weather={data.todayWeather} pick={data.todayPick} />
				<IslandLinks />
				<footer class="flex flex-col gap-2 border-t pt-3 text-[11px] text-muted-foreground">
					<div class="flex flex-wrap items-center justify-between gap-1">
						<a
							href="https://www.conselldemallorca.net/"
							target="_blank"
							rel="noopener noreferrer"
							class="inline-flex items-center gap-1 hover:underline"
						>
							<span class="sr-only">{m.footer_data_from()}</span> Consell de Mallorca <ArrowUpRight
								class="size-3"
							/>
						</a>
						{#if data.generatedAt}
							<span>{m.footer_updated({ time: fmtUpdatedAt(data.generatedAt) })}</span>
						{/if}
					</div>
					<div class="flex flex-wrap items-center justify-between gap-1">
						<a href={resolve('/support')} class="hover:underline">{m.footer_contact()}</a>
						<a
							href="https://revolut.me/xiscosc"
							target="_blank"
							rel="noopener noreferrer"
							class="inline-flex items-center gap-1 hover:underline"
						>
							<Coffee class="size-3.5" />{m.footer_kofi()}
						</a>
					</div>
				</footer>
			</div>
		</div>
	</aside>

	<div class="relative min-w-0 shrink-0 md:flex md:flex-1 md:flex-col">
		<div class="relative h-[clamp(21rem,calc(100svh-24rem),34rem)] md:h-auto md:flex-1">
			<CyclingMap {checker} {incidents} notes={data.notes} />
			<CookieConsent />
		</div>
		<AltitudeVisualizer
			{checker}
			notes={data.notes}
			bind:open={altitudeOpen}
			class="rounded-none md:absolute md:right-16 md:bottom-5 md:left-5 md:z-10 md:rounded-[10px]"
		/>
	</div>
</main>
