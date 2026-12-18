<script lang="ts">
	import type { RouteChecker } from '$lib/route-check.svelte';
	import { FAMOUS_ROUTES, loadGeometry, routeName } from '$lib/famous-routes';
	import { findAffectedIncidents } from '$lib/gpx';
	import { isBusOnlyClosure } from '$lib/cycling-roads';
	import { isActiveOn, type Incident } from '$lib/incidents';
	import { densify, DENSIFY_M } from '$lib/share';
	import { todayIso } from '$lib/weather';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { resolve } from '$app/paths';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

	let { checker, incidents }: { checker: RouteChecker; incidents: Incident[] } = $props();

	const nf = $derived(new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 0 }));
	const today = todayIso();
	const active = $derived(incidents.filter((i) => isActiveOn(i, today) && !isBusOnlyClosure(i)));

	/** Today's verdict per route, worked out one route at a time after the page is up. */
	let blocked = $state.raw<Record<string, boolean>>({});
	$effect(() => {
		const current = active;
		let cancelled = false;
		(async () => {
			const out: Record<string, boolean> = {};
			for (const route of FAMOUS_ROUTES) {
				const geometry = await loadGeometry(route.slug);
				if (cancelled || !geometry) return;
				const hits = await findAffectedIncidents(densify(geometry, DENSIFY_M), current);
				out[route.slug] = hits.length > 0;
				blocked = { ...out };
			}
		})();
		return () => {
			cancelled = true;
		};
	});
</script>

{#if FAMOUS_ROUTES.length}
	<section aria-labelledby="famous-routes">
		<h2
			id="famous-routes"
			class="mb-2 flex items-baseline justify-between text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase"
		>
			{m.famous_routes_title()}
			<a href={resolve('/routes')} class="tracking-normal normal-case hover:underline"
				>{m.famous_routes_all()}</a
			>
		</h2>
		<ul class="flex flex-col divide-y border-y">
			{#each FAMOUS_ROUTES as route (route.slug)}
				{@const name = routeName(route)}
				<li>
					<button
						type="button"
						class="flex w-full items-center gap-2 py-2 text-left hover:bg-muted/50 disabled:opacity-60"
						disabled={checker.isProcessing}
						onclick={() => checker.loadFamous(route.slug)}
						aria-label={m.famous_routes_check({ route: name })}
					>
						<span class="min-w-0 flex-1">
							<span class="block truncate text-[13px] font-semibold">{name}</span>
							<span class="text-[11px] text-muted-foreground">
								{nf.format(route.distanceM / 1000)} km · ↑ {nf.format(route.gainM)} m
							</span>
						</span>
						{#if route.slug in blocked}
							{#if blocked[route.slug]}
								<span
									class="inline-flex items-center gap-1 text-[11px] font-medium text-[#a34412] dark:text-amber-200"
								>
									<TriangleAlert class="size-3.5" />{m.famous_routes_blocked()}
								</span>
							{:else}
								<span
									class="inline-flex items-center gap-1 text-[11px] font-medium text-[#206743] dark:text-emerald-300"
								>
									<CircleCheck class="size-3.5" />{m.famous_routes_clear()}
								</span>
							{/if}
						{/if}
					</button>
				</li>
			{/each}
		</ul>
	</section>
{/if}
