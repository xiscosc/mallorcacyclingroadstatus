<script lang="ts">
	import type { Placement } from '$lib/analytics/events';
	import { raceHref } from '$lib/analytics/partner-links';
	import { m } from '$lib/paraglide/messages';
	import ExternalLink from '@lucide/svelte/icons/external-link';

	/**
	 * Race page on our partner Mallorca Runs, shown as a chip rather than a plain source link.
	 * Goes through `/go` so the click is counted.
	 */
	let {
		href,
		placement,
		class: className
	}: { href: string; placement: Placement; class?: string } = $props();
</script>

<a
	href={raceHref(href, placement)}
	target="_blank"
	rel="nofollow noopener"
	class={[
		'inline-flex w-fit items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-xs font-medium text-foreground no-underline transition-colors hover:bg-muted',
		className
	]}
>
	<img src="/partners/mallorcaruns.svg" alt="" width="16" height="16" class="shrink-0" />
	{m.mallorca_runs_link()}
	<ExternalLink class="size-3 shrink-0 opacity-60" />
</a>
