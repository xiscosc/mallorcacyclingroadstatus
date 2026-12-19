<script lang="ts">
	import { localizedPath } from '$lib/seo';
	import { page } from '$app/state';
	import { pageHref } from '$lib/paths';
	import LanguageSwitcher from '$lib/components/language-switcher.svelte';
	import ThemeSwitcher from '$lib/components/theme-switcher.svelte';
	import { EXPLORE_LINKS } from '$lib/explore';
	import { m } from '$lib/paraglide/messages';
	import { deLocalizeUrl } from '$lib/paraglide/runtime';

	/** Top bar from `md` up: logo, the content pages and the settings. Phones use `SiteHeader`. */
	const path = $derived(deLocalizeUrl(page.url).pathname);
	const current = (href: string) => path === href || path.startsWith(`${href}/`);
</script>

<header class="hidden h-14 shrink-0 items-center gap-6 border-b bg-background px-6 md:flex">
	<a href={pageHref('/')} class="flex shrink-0 items-center gap-2.5">
		<img
			class="size-9 scale-[1.34] [mask-image:radial-gradient(ellipse,black_54%,transparent_71%)] dark:scale-100 dark:rounded-full dark:[mask-image:none]"
			src="/favicons/android-chrome-192x192.png"
			alt=""
			width="192"
			height="192"
		/>
		<span class="text-[15px] leading-tight font-bold tracking-tight"
			>{m.home_heading()} {m.home_heading_status()}</span
		>
	</a>
	<nav aria-label={m.nav_explore()} class="min-w-0 flex-1">
		<ul class="flex items-center gap-1">
			{#each EXPLORE_LINKS as link (link.href)}
				<li>
					<a
						href={localizedPath(link.href)}
						aria-current={current(link.href) ? 'page' : undefined}
						class="rounded-md px-2.5 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground hover:bg-muted hover:text-foreground aria-[current]:text-foreground aria-[current]:underline aria-[current]:decoration-2 aria-[current]:underline-offset-[6px]"
						>{link.label()}</a
					>
				</li>
			{/each}
		</ul>
	</nav>
	<div class="flex shrink-0 items-center">
		<LanguageSwitcher size="icon" />
		<ThemeSwitcher />
	</div>
</header>
