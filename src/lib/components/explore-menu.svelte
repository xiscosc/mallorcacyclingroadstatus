<script lang="ts">
	import { Button, type ButtonSize } from '$lib/components/ui/button';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import { EXPLORE_LINKS } from '$lib/explore';
	import { m } from '$lib/paraglide/messages';
	import Menu from '@lucide/svelte/icons/menu';

	/** The content pages behind one header button on phones, so the map keeps the page to itself. */
	let { size = 'icon', class: className = '' }: { size?: ButtonSize; class?: string } = $props();
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				variant="ghost"
				{size}
				aria-label={m.nav_explore()}
				class={['shrink-0', className]}
			>
				<Menu class="size-4" />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" class="w-56">
		{#each EXPLORE_LINKS as link (link.href)}
			{@const Icon = link.icon}
			<DropdownMenu.Item>
				{#snippet child({ props })}
					<a {...props} href={link.href}><Icon class="size-4 opacity-70" />{link.label()}</a>
				{/snippet}
			</DropdownMenu.Item>
		{/each}
	</DropdownMenu.Content>
</DropdownMenu.Root>
