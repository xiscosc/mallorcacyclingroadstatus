<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Footprints from '@lucide/svelte/icons/footprints';
	import ExternalLink from '@lucide/svelte/icons/external-link';

	/** Race page on our partner Mallorca Runs, shown as a chip rather than a plain source link. */
	let { href, class: className }: { href: string; class?: string } = $props();
</script>

<a
	{href}
	target="_blank"
	rel="noopener noreferrer"
	class={[
		'inline-flex w-fit items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-xs font-medium text-foreground no-underline transition-colors hover:bg-muted',
		className
	]}
>
	<Footprints class="size-3.5 shrink-0" />
	{m.mallorca_runs_link()}
	<ExternalLink class="size-3 shrink-0 opacity-60" />
</a>
