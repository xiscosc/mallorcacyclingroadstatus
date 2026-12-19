<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import SiteHeader from '$lib/components/site-header.svelte';
	import IslandLinks from '$lib/components/island-links.svelte';
	import { Button } from '$lib/components/ui/button';
	import { SITE_ORIGIN } from '$lib/seo';
	import { m } from '$lib/paraglide/messages';
	import { getLocale, localizeUrl } from '$lib/paraglide/runtime';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	type Crumb = { label: string; href?: string };
	let {
		title,
		description,
		heading,
		lead,
		crumbs = [],
		jsonLd = [],
		children
	}: {
		/** `<title>` and social title. */
		title: string;
		description: string;
		/** The page's h1. */
		heading: string;
		lead?: string;
		/** After "Home"; the last one is the current page. */
		crumbs?: Crumb[];
		/** Extra schema.org nodes for this page, next to its BreadcrumbList. */
		jsonLd?: object[];
		children: Snippet;
	} = $props();

	const abs = (href: string) => localizeUrl(`${SITE_ORIGIN}${href}`, { locale: getLocale() }).href;
	const breadcrumb = $derived({
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'BreadcrumbList',
				itemListElement: [{ label: m.nav_home(), href: '/' }, ...crumbs].map((c, i, all) => ({
					'@type': 'ListItem',
					position: i + 1,
					name: c.label,
					item: i === all.length - 1 ? abs(page.url.pathname) : abs(c.href ?? '/')
				}))
			},
			...jsonLd
		]
	});
	const jsonLdScript = $derived(
		`<script type="application/ld+json">${JSON.stringify(breadcrumb).replace(/</g, '\\u003c')}</` +
			`script>`
	);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	{@html jsonLdScript}
</svelte:head>

<main class="relative flex flex-1 flex-col">
	<!-- Phones: header, back button, then the article as a sheet and the partner links under it.
	     From `md` up the layout's top bar does the navigating, so the page is one centred article. -->
	<SiteHeader support />
	<div class="px-4 pb-4 md:hidden">
		<Button
			href={resolve('/')}
			class="h-11 w-full gap-2 rounded-[10px] font-semibold hover:bg-primary/90"
		>
			<ArrowLeft />{m.support_back_to_map()}
		</Button>
	</div>
	<div class="order-last px-4 py-2 md:hidden">
		<IslandLinks />
	</div>

	<article
		class="min-w-0 flex-1 rounded-t-2xl bg-card px-5 py-7 text-card-foreground sm:px-8 md:rounded-none md:py-12"
	>
		<div class="mx-auto max-w-[48rem]">
			<nav aria-label={m.nav_breadcrumb()} class="mb-4 text-xs text-muted-foreground">
				<ol class="flex flex-wrap items-center gap-1">
					<li><a href={resolve('/')} class="hover:underline">{m.nav_home()}</a></li>
					{#each crumbs as crumb, i (i)}
						<li class="flex items-center gap-1">
							<ChevronRight class="size-3" />
							{#if crumb.href && i < crumbs.length - 1}
								<a href={crumb.href} class="hover:underline">{crumb.label}</a>
							{:else}
								<span aria-current="page">{crumb.label}</span>
							{/if}
						</li>
					{/each}
				</ol>
			</nav>
			<header class="pb-6">
				<h1 class="text-3xl font-bold tracking-tight md:text-4xl">{heading}</h1>
				{#if lead}<p class="mt-3 leading-relaxed text-muted-foreground">{lead}</p>{/if}
			</header>
			{@render children()}
			<div class="mt-8 hidden max-w-sm md:block">
				<IslandLinks />
			</div>
		</div>
	</article>
</main>
