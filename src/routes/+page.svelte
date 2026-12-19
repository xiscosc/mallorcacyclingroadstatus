<script lang="ts">
	import CyclingMap from '$lib/components/cycling-map.svelte';
	import SiteHeader from '$lib/components/site-header.svelte';
	import IslandLinks from '$lib/components/island-links.svelte';
	import CookieConsent from '$lib/components/cookie-consent.svelte';
	import { createRouteChecker } from '$lib/route-check.svelte';
	import { catalogTrack, type RouteStart } from '$lib/famous-routes';
	import { hasEnded } from '$lib/incidents';
	import RouteCheckMenu from '$lib/components/route-check-menu.svelte';
	import RouteCheckBanner from '$lib/components/route-check-banner.svelte';
	import AltitudeVisualizer from '$lib/components/altitude-visualizer.svelte';
	import TodayWeather from '$lib/components/today-weather.svelte';
	import FamousRoutes from '$lib/components/famous-routes.svelte';
	import { DateTime } from 'luxon';
	import { getLocale } from '$lib/paraglide/runtime';
	import { pageHref } from '$lib/paths';
	import { page } from '$app/state';
	import { onMount, tick } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import type { StoredShare } from '$lib/share';
	import { m } from '$lib/paraglide/messages';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import Compass from '@lucide/svelte/icons/compass';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Coffee from '@lucide/svelte/icons/coffee';
	import type { PageData } from './$types';

	// `shared` comes from `/share/[id]`: the saved route, or null once it has expired.
	let { data }: { data: PageData & { shared?: StoredShare | null } } = $props();

	const incidents = $derived(data.incidents.filter((i) => !hasEnded(i)));

	const checker = createRouteChecker(() => incidents);
	let altitudeOpen = $state(true);
	let group = $state<RouteStart | 'climbs'>('palma');
	const desktop = new MediaQuery('(min-width: 48rem)');
	let overlayHeight = $state(0);
	let mapPanel: HTMLDivElement;

	async function showTrack(id: string) {
		altitudeOpen = true;
		await checker.loadFamous(id);
		await tick();
		if (!desktop.current && checker.track) mapPanel.scrollIntoView({ block: 'start' });
	}

	onMount(() => {
		if (isShare) {
			void checker.loadShared(data.shared ?? null);
			return;
		}
		const id = page.url.searchParams.get('route');
		if (!id) return;
		const track = catalogTrack(id);
		if (track) group = 'start' in track ? track.start : 'climbs';
		void checker.loadFamous(id);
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
		<div class="bg-background px-4 pb-2 md:px-0 md:pt-5 md:pb-0">
			<a
				href={pageHref('/where-to-ride')}
				class="flex items-center gap-2 rounded-[10px] border border-primary/20 bg-primary/10 px-3 py-2.5 text-sm font-semibold text-primary hover:bg-primary/15"
			>
				<Compass class="size-5" />{m.nav_where_to_ride()}<ChevronRight class="ml-auto size-4" />
			</a>
		</div>

		<!-- On phones the sheet tucks its rounded top over the altitude panel's padding, so the
		     corners sit on the panel instead of showing the page background beside it. -->
		<div
			class={[
				'order-last flex flex-1 flex-col gap-5 rounded-t-2xl bg-background px-4 pt-4 pb-3 md:gap-6 md:rounded-none md:px-0 md:pt-6 md:pb-5',
				checker.profile && 'relative z-[1] max-md:-mt-4'
			]}
		>
			<RouteCheckMenu
				{checker}
				turnstileSiteKey={data.turnstileSiteKey}
				stravaToken={data.stravaToken}
				stravaAthleteId={data.stravaAthleteId}
			/>
			<RouteCheckBanner
				{checker}
				notes={data.notes}
				turnstileSiteKey={data.turnstileSiteKey}
				bind:altitudeOpen
			/>
			{#if !isShare && (!checker.track || checker.selectedTrack)}
				<FamousRoutes
					selected={checker.selectedTrack}
					busy={checker.isProcessing}
					bind:group
					onselect={showTrack}
				/>
			{/if}
			<div class="mt-auto">
				<TodayWeather weather={data.todayWeather} />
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
						<a href={pageHref('/support')} class="hover:underline">{m.footer_contact()}</a>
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

	<div bind:this={mapPanel} class="relative min-w-0 shrink-0 md:flex md:flex-1 md:flex-col">
		<div class="relative h-[clamp(21rem,calc(100svh-24rem),34rem)] md:h-auto md:flex-1">
			<CyclingMap
				{checker}
				{incidents}
				notes={data.notes}
				overlayHeight={desktop.current ? overlayHeight : 0}
			/>
			<CookieConsent />
		</div>
		<div
			class={[
				'md:absolute md:right-16 md:bottom-5 md:left-5 md:z-10',
				checker.profile && 'max-md:bg-card max-md:pb-4'
			]}
			bind:clientHeight={overlayHeight}
		>
			<AltitudeVisualizer
				{checker}
				notes={data.notes}
				bind:open={altitudeOpen}
				class="rounded-none max-md:shadow-none md:rounded-[10px]"
			/>
		</div>
	</div>
</main>
