<script lang="ts">
	import { pageHref } from '$lib/paths';
	import type { CatalogTrack } from '$lib/famous-routes';
	import TrackSummary from './track-summary.svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	let { tracks }: { tracks: (CatalogTrack & { note?: string })[] } = $props();
</script>

<ul class="grid gap-2 lg:grid-cols-2">
	{#each tracks as track (track.id)}
		<li>
			<a
				href={'family' in track
					? pageHref('/routes/[slug]', { slug: track.slug })
					: pageHref('/climbs/[slug]', { slug: track.slug })}
				class="group flex h-full flex-col gap-2 rounded-[10px] border p-3 hover:border-primary/40 hover:bg-muted/50"
			>
				<span class="flex items-center gap-2">
					<TrackSummary {track} />
					<ChevronRight class="size-4 shrink-0 text-muted-foreground" />
				</span>
				{#if track.note}<span class="text-xs text-muted-foreground">{track.note}</span>{/if}
			</a>
		</li>
	{/each}
</ul>
