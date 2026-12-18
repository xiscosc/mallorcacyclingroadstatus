<script lang="ts">
	import { resolve } from '$app/paths';
	import { analytics, resetCookieChoice } from '$lib/analytics/client.svelte';
	import * as Accordion from '$lib/components/ui/accordion';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { CYCLING_ROAD_REGIONS, CYCLING_ROADS } from '$lib/cycling-roads';
	import { m } from '$lib/paraglide/messages';
	import SiteHeader from '$lib/components/site-header.svelte';
	import IslandLinks from '$lib/components/island-links.svelte';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';

	const contactLabel = 'linktr.ee/xiscosc';
	const contactUrl = 'https://' + contactLabel;
	const sections = [
		{ id: 'contact', title: m.support_contact_heading },
		{ id: 'about', title: m.support_about_heading },
		{ id: 'roads', title: m.support_roads_heading },
		{ id: 'privacy', title: m.support_privacy_heading }
	];
	const totalRoads = CYCLING_ROADS.length;

	const REGION_NAME: Record<string, () => string> = {
		'tramuntana-core': m.region_tramuntana_core,
		'tramuntana-south-west': m.region_tramuntana_south_west,
		'tramuntana-raiguer': m.region_tramuntana_raiguer,
		'formentor-north': m.region_formentor_north,
		'north-coast-feeders': m.region_north_coast,
		'pla-central': m.region_pla,
		llevant: m.region_llevant,
		'migjorn-southeast': m.region_migjorn,
		'south-migjorn': m.region_south
	};
	const REGION_DESCRIPTION: Record<string, () => string> = {
		'tramuntana-core': m.region_tramuntana_core_description,
		'tramuntana-south-west': m.region_tramuntana_south_west_description,
		'tramuntana-raiguer': m.region_tramuntana_raiguer_description,
		'formentor-north': m.region_formentor_north_description,
		'north-coast-feeders': m.region_north_coast_description,
		'pla-central': m.region_pla_description,
		llevant: m.region_llevant_description,
		'migjorn-southeast': m.region_migjorn_description,
		'south-migjorn': m.region_south_description
	};
</script>

<svelte:head>
	<title>{m.support_meta_title()}</title>
	<meta name="description" content={m.support_meta_description()} />
	<meta property="og:title" content={m.support_meta_title()} />
	<meta property="og:description" content={m.support_meta_description()} />
	<meta name="twitter:title" content={m.support_meta_title()} />
	<meta name="twitter:description" content={m.support_meta_description()} />
</svelte:head>

<main class="relative flex flex-1 flex-col md:flex-row">
	<aside class="contents md:block md:w-[clamp(19rem,31vw,22rem)] md:shrink-0 md:px-6">
		<SiteHeader support />
		<div
			class="contents md:sticky md:top-0 md:flex md:min-h-[calc(100dvh-7rem)] md:flex-col md:gap-8 md:py-6"
		>
			<div class="px-4 pb-4 md:px-0 md:pb-0">
				<Button
					href={resolve('/')}
					class="h-11 w-full gap-2 rounded-[10px] font-semibold hover:bg-primary/90 md:h-12"
				>
					<ArrowLeft />{m.support_back_to_map()}
				</Button>
				<nav aria-label={m.support_heading()} class="mt-6 hidden flex-col divide-y md:flex">
					{#each sections as section (section.id)}
						<a
							href={'#' + section.id}
							class="group flex items-center justify-between gap-2 py-3.5 text-sm font-medium hover:underline"
						>
							{section.title()}
							<ArrowDown
								class="size-4 shrink-0 text-muted-foreground group-hover:text-foreground"
							/>
						</a>
					{/each}
				</nav>
			</div>
			<div class="order-last mt-auto px-4 py-2 md:p-0">
				<IslandLinks />
			</div>
		</div>
	</aside>

	<article
		class="min-w-0 flex-1 rounded-t-2xl bg-card px-5 py-7 text-card-foreground sm:px-8 md:rounded-none md:py-12 lg:px-14"
	>
		<div class="mx-auto max-w-[42rem] divide-y">
			<header class="pb-7">
				<h1 class="text-3xl font-bold tracking-tight md:pr-20 md:text-4xl">
					{m.support_heading()}
				</h1>
				<p class="mt-3 leading-relaxed text-muted-foreground">{m.support_intro()}</p>
			</header>

			<section id="contact">
				<h2>{m.support_contact_heading()}</h2>
				<p>{m.support_contact_text()}</p>
				<a
					href={contactUrl}
					target="_blank"
					rel="noopener noreferrer"
					class="inline-flex w-fit items-center gap-1.5 font-semibold text-[#206743] underline underline-offset-4 dark:text-emerald-300"
				>
					{contactLabel}<ArrowUpRight class="size-4" />
				</a>
			</section>

			<section id="about">
				<h2>{m.support_about_heading()}</h2>
				<div class="flex flex-col gap-3">
					<p>
						<span class="font-medium text-foreground">{m.support_about_paragraph_1_strong()}</span>
						{m.support_about_paragraph_1_rest()}
					</p>
					<p>{m.support_about_paragraph_2()}</p>
				</div>
			</section>

			<section id="roads">
				<div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
					<h2>{m.support_roads_heading()}</h2>
					<span class="text-xs text-muted-foreground">
						{m.support_roads_summary({
							roads: totalRoads,
							regions: CYCLING_ROAD_REGIONS.length
						})}
					</span>
				</div>
				<p>
					{m.support_roads_intro()}
				</p>
				<Accordion.Root type="single" class="w-full text-foreground">
					{#each CYCLING_ROAD_REGIONS as region (region.id)}
						<Accordion.Item value={region.id}>
							<Accordion.Trigger>
								<span class="flex min-w-0 flex-1 items-baseline justify-between gap-3">
									<span class="font-medium text-foreground"
										>{REGION_NAME[region.id]?.() ?? region.name}</span
									>
									<span class="shrink-0 text-xs font-normal text-muted-foreground">
										{m.support_roads_count({ count: region.roads.length })}
									</span>
								</span>
							</Accordion.Trigger>
							<Accordion.Content>
								<p class="mb-3 text-xs text-muted-foreground">
									{REGION_DESCRIPTION[region.id]?.() ?? region.description}
								</p>
								<div class="flex flex-wrap gap-1.5">
									{#each region.roads as road (road)}
										<Badge variant="secondary" class="font-mono">{road}</Badge>
									{/each}
								</div>
							</Accordion.Content>
						</Accordion.Item>
					{/each}
				</Accordion.Root>
				<p>
					{m.support_roads_missing_intro()}
					<a
						href={contactUrl}
						target="_blank"
						rel="noopener noreferrer"
						class="underline underline-offset-2 hover:text-foreground">{contactLabel}</a
					>
					{m.support_roads_missing_outro()}
				</p>
			</section>

			<section id="privacy">
				<h2>{m.support_privacy_heading()}</h2>
				<div class="flex flex-col gap-3">
					<p>
						<span class="font-medium text-foreground">{m.support_privacy_lead_strong()}</span>
						{m.support_privacy_lead_rest()}
					</p>
					<ul class="flex list-disc flex-col gap-2 pl-5">
						<li>
							<span class="font-medium text-foreground">{m.support_privacy_gpx_strong()}</span>
							{m.support_privacy_gpx_rest()}
						</li>
						<li>
							<span class="font-medium text-foreground">{m.support_privacy_komoot_strong()}</span>
							{m.support_privacy_komoot_rest()}
						</li>
						<li>
							<span class="font-medium text-foreground">{m.support_privacy_strava_strong()}</span>
							{m.support_privacy_strava_rest()}
							<a
								href="https://www.strava.com/settings/apps"
								target="_blank"
								rel="noopener noreferrer"
								class="underline underline-offset-2 hover:text-foreground"
								>{m.support_privacy_strava_link()}</a
							>.
						</li>
						<li>
							<span class="font-medium text-foreground">{m.support_privacy_share_strong()}</span>
							{m.support_privacy_share_rest()}
						</li>
						<li>
							<span class="font-medium text-foreground">{m.support_privacy_analytics_strong()}</span
							>
							{m.support_privacy_analytics_rest()}
							{#if analytics.consent}
								<button
									type="button"
									onclick={resetCookieChoice}
									class="underline underline-offset-2 hover:text-foreground"
									>{m.support_privacy_cookie_settings()}</button
								>.
							{/if}
						</li>
					</ul>
					<p>
						{m.support_privacy_outro_intro()}
						<a
							href={contactUrl}
							target="_blank"
							rel="noopener noreferrer"
							class="underline underline-offset-2 hover:text-foreground">{contactLabel}</a
						>.
					</p>
				</div>
			</section>
			<footer class="pt-6">
				<a
					href={resolve('/')}
					class="inline-flex items-center gap-2 text-sm font-medium hover:underline"
				>
					<ArrowLeft class="size-4" />{m.support_back_to_map()}
				</a>
			</footer>
		</div>
	</article>
</main>

<style>
	section {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding-block: 1.75rem;
		color: var(--muted-foreground);
		font-size: 0.9375rem;
		line-height: 1.65;
	}
	h2 {
		font-size: 1.25rem;
		font-weight: 600;
		letter-spacing: -0.025em;
		line-height: 1.3;
		color: var(--foreground);
	}
</style>
