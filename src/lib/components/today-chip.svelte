<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

	/** Today's incident count for a list entry, or `clearText` when there are none. */
	let { count, clearText }: { count: number; clearText: string } = $props();
</script>

{#if count}
	<span
		class="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-[#a34412] dark:text-amber-200"
	>
		<TriangleAlert class="size-4" />{m.status_incidents_today({ count })}
	</span>
{:else}
	<span
		class="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-[#206743] dark:text-emerald-300"
	>
		<CircleCheck class="size-4" />{clearText}
	</span>
{/if}
