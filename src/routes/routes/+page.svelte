<script lang="ts">
	import ContentPage from '$lib/components/content-page.svelte';
	import { famousRoute, routeName, routeDescription } from '$lib/famous-routes';
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const nf = $derived(new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 0 }));
</script>

<ContentPage
	title={m.routes_meta_title()}
	description={m.routes_meta_description()}
	heading={m.routes_heading()}
	lead={m.routes_lead()}
	crumbs={[{ label: m.nav_routes() }]}
>
	<ul class="flex flex-col divide-y border-y">
		{#each data.routes as r (r.slug)}
			{@const route = famousRoute(r.slug)!}
			<li>
				<a
					href={resolve('/routes/[slug]', { slug: r.slug })}
					class="group flex flex-col gap-1 py-4"
				>
					<span class="flex items-center justify-between gap-3">
						<span class="text-lg font-semibold group-hover:underline">{routeName(route)}</span>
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
					<span class="text-sm text-muted-foreground">{routeDescription(route)}</span>
					<span class="text-xs text-muted-foreground">
						{nf.format(route.distanceM / 1000)} km · ↑ {nf.format(route.gainM)} m · {route.roads.join(
							', '
						)}
					</span>
				</a>
			</li>
		{:else}
			<li class="py-4 text-sm text-muted-foreground">{m.routes_none()}</li>
		{/each}
	</ul>
	<p class="pt-3 text-xs text-muted-foreground">{m.routes_data_credit()}</p>
</ContentPage>
