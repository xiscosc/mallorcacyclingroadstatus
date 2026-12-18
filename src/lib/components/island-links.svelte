<script lang="ts">
	import { track } from '$lib/analytics/client.svelte';
	import type { Partner } from '$lib/analytics/events';
	import { partnerLink } from '$lib/analytics/partner-links';
	import { m } from '$lib/paraglide/messages';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';

	const links: {
		name: string;
		partner: Partner;
		description: () => string;
		logo: string;
		round: boolean;
	}[] = [
		{
			name: 'Catalina Mallorca',
			partner: 'catalina',
			description: m.island_bike_rental,
			logo: '/partners/catalina-mallorca.png',
			round: true
		},
		{
			name: 'mallorcaruns',
			partner: 'mallorcaruns',
			description: m.island_running,
			logo: '/partners/mallorcaruns.svg',
			round: false
		}
	];

	/** Only Mallorca Runs asked for a followed link (for search); Catalina stays nofollow. */
	const REL: Record<Partner, string> = { catalina: 'nofollow noopener', mallorcaruns: 'noopener' };

	function countClick(partner: Partner) {
		track({ event: 'partner_click', partner, placement: 'sidebar' });
	}
</script>

<section aria-labelledby="island-links">
	<h2
		id="island-links"
		class="sr-only text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase md:not-sr-only md:pb-3"
	>
		{m.island_links()}
	</h2>
	<div class="grid grid-cols-2 gap-x-3 md:grid-cols-1">
		{#each links as { name, partner, description, logo, round } (partner)}
			<a
				href={partnerLink(partner).href}
				target="_blank"
				rel={REL[partner]}
				onclick={() => countClick(partner)}
				onauxclick={(e) => e.button === 1 && countClick(partner)}
				class="group flex items-center gap-2 border-t py-3 md:gap-3"
			>
				<img
					src={logo}
					alt=""
					width="36"
					height="36"
					class="size-7 shrink-0 md:size-9"
					class:rounded-full={round}
				/>
				<span class="min-w-0">
					<span class="text-[13px] font-semibold tracking-tight group-hover:underline md:text-sm"
						>{name}</span
					>
					<span class="mt-0.5 block text-[11px] text-muted-foreground md:text-xs"
						>{description()}</span
					>
				</span>
				<ArrowUpRight class="ml-auto hidden size-4 shrink-0 text-muted-foreground sm:block" />
			</a>
		{/each}
	</div>
</section>
