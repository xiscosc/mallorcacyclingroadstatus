<script lang="ts">
	import { Button, type ButtonSize } from '$lib/components/ui/button';
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
	import { m } from '$lib/paraglide/messages';
	import { THEME_PREFERENCES, theme, themePreference, type ThemePreference } from '$lib/theme';
	import Sun from '@lucide/svelte/icons/sun';
	import Moon from '@lucide/svelte/icons/moon';
	import Monitor from '@lucide/svelte/icons/monitor';
	import Check from '@lucide/svelte/icons/check';

	let { size = 'icon' }: { size?: ButtonSize } = $props();

	const OPTIONS: Record<ThemePreference, { label: () => string; icon: typeof Sun }> = {
		system: { label: m.theme_system, icon: Monitor },
		light: { label: m.theme_light, icon: Sun },
		dark: { label: m.theme_dark, icon: Moon }
	};
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="ghost" {size} aria-label={m.theme_menu()} class="shrink-0">
				{#if $theme === 'dark'}
					<Moon />
				{:else}
					<Sun />
				{/if}
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" class="w-40">
		{#each THEME_PREFERENCES as preference (preference)}
			{@const Icon = OPTIONS[preference].icon}
			<DropdownMenu.Item onSelect={() => themePreference.set(preference)}>
				<Icon class="size-4 opacity-70" />
				<span class="flex-1">{OPTIONS[preference].label()}</span>
				{#if preference === $themePreference}
					<Check class="size-4 opacity-70" />
				{/if}
			</DropdownMenu.Item>
		{/each}
	</DropdownMenu.Content>
</DropdownMenu.Root>
