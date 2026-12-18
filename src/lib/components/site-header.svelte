<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { Button } from '$lib/components/ui/button';
	import { theme, toggleTheme } from '$lib/theme';
	import LanguageSwitcher from '$lib/components/language-switcher.svelte';
	import Sun from '@lucide/svelte/icons/sun';
	import Moon from '@lucide/svelte/icons/moon';

	let { support = false }: { support?: boolean } = $props();
</script>

<header
	class="flex items-center gap-3.5 bg-background px-5 pt-4 pb-3 md:gap-3 md:border-b md:px-0 md:py-6"
>
	<img
		class="size-11 shrink-0 scale-[1.34] [mask-image:radial-gradient(ellipse,black_54%,transparent_71%)] md:size-16 dark:scale-100 dark:rounded-full dark:[mask-image:none]"
		src="/favicons/android-chrome-192x192.png"
		alt=""
		width="192"
		height="192"
	/>
	<svelte:element
		this={support ? 'p' : 'h1'}
		class="min-w-0 flex-1 text-base leading-tight font-bold tracking-tight md:text-xl"
	>
		{m.home_heading()}
		<span
			class="block text-[13px] font-medium text-muted-foreground md:text-lg md:font-bold md:text-foreground"
			>{m.home_heading_status()}</span
		>
	</svelte:element>
	<div
		class="flex items-center md:absolute md:top-5 md:right-5 md:z-10 md:rounded-[10px] md:bg-card md:p-1 md:shadow-sm"
	>
		<LanguageSwitcher size="icon" />
		<Button variant="ghost" size="icon" onclick={toggleTheme} aria-label={m.toggle_theme()}>
			{#if $theme === 'dark'}
				<Sun />
			{:else}
				<Moon />
			{/if}
		</Button>
	</div>
</header>
