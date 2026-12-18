<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';

	const links = [
		{
			name: 'Catalina Mallorca',
			href: 'https://www.catalinamallorca.com/?utm_source=mallorcacyclingroads.cc',
			description: m.island_bike_rental,
			logo: '/partners/catalina-mallorca.png',
			round: true
		},
		{
			name: 'mallorcaruns',
			href: 'https://www.mallorcaruns.com/?utm_source=mallorcacyclingroads.cc',
			description: m.island_running,
			logo: '/partners/mallorcaruns.svg',
			round: false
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
		{#each links as { name, href, description, logo, round } (href)}
			<a
				{href}
				target="_blank"
				rel="noopener noreferrer"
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
