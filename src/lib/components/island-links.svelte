<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Bike from '@lucide/svelte/icons/bike';
	import Footprints from '@lucide/svelte/icons/footprints';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';

	const links = [
		{
			name: 'Catalina Mallorca',
			href: 'https://www.catalinamallorca.com/?utm_source=mallorcacyclingroads.cc',
			description: m.island_bike_rental,
			icon: Bike
		},
		{
			name: 'mallorcaruns',
			href: 'https://www.mallorcaruns.com/?utm_source=mallorcacyclingroads.cc',
			description: m.island_running,
			icon: Footprints
		}
	];
</script>

<section aria-labelledby="island-links">
	<h2
		id="island-links"
		class="sr-only text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase md:not-sr-only md:pb-3"
	>
		{m.island_links()}
	</h2>
	<div class="grid grid-cols-2 gap-x-3 md:grid-cols-1">
		{#each links as { name, href, description, icon: Icon } (href)}
			<a
				{href}
				target="_blank"
				rel="noopener noreferrer"
				class="group flex items-center gap-1 border-t py-3 md:gap-3"
			>
				<Icon class="hidden size-5 shrink-0 md:block" />
				<span class="min-w-0">
					<span class="text-[13px] font-semibold tracking-tight group-hover:underline md:text-sm"
						>{name}</span
					>
					<span class="mt-0.5 block text-[11px] text-muted-foreground md:text-xs"
						>{description()}</span
					>
				</span>
				<ArrowUpRight class="size-3.5 shrink-0 text-muted-foreground md:ml-auto md:size-4" />
			</a>
		{/each}
	</div>
</section>
