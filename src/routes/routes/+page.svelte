<script lang="ts">
	import { formatWhole } from '$lib/format';
	import ContentPage from '$lib/components/content-page.svelte';
	import TodayChip from '$lib/components/today-chip.svelte';
	import { famousRoute, routeName, routeDescription } from '$lib/famous-routes';
	import { resolve } from '$app/paths';
	import { m } from '$lib/paraglide/messages';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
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
						<TodayChip count={r.today} clearText={m.status_clear_today()} />
					</span>
					<span class="text-sm text-muted-foreground">{routeDescription(route)}</span>
					<span class="text-xs text-muted-foreground">
						{formatWhole(route.distanceM / 1000)} km · ↑ {formatWhole(route.gainM)} m · {route.roads.join(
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
