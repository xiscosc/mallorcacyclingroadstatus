<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import LanguageSwitcher from '$lib/components/language-switcher.svelte';
	import ThemeSwitcher from '$lib/components/theme-switcher.svelte';
	import ExploreMenu from '$lib/components/explore-menu.svelte';

	/** Phones only: from `md` up `DesktopHeader` (in the layout) takes over. Not sticky on purpose. */
	let { support = false }: { support?: boolean } = $props();
</script>

<header class="flex items-center gap-3.5 bg-background px-5 pt-4 pb-3 md:hidden">
	<img
		class="size-11 shrink-0 scale-[1.34] [mask-image:radial-gradient(ellipse,black_54%,transparent_71%)] dark:scale-100 dark:rounded-full dark:[mask-image:none]"
		src="/favicons/android-chrome-192x192.png"
		alt=""
		width="192"
		height="192"
	/>
	<svelte:element
		this={support ? 'p' : 'h1'}
		class="min-w-0 flex-1 text-base leading-tight font-bold tracking-tight"
	>
		{m.home_heading()}
		<span class="block text-[13px] font-medium text-muted-foreground"
			>{m.home_heading_status()}</span
		>
	</svelte:element>
	<div class="flex items-center">
		<ExploreMenu />
		<LanguageSwitcher size="icon" />
		<ThemeSwitcher />
	</div>
</header>
