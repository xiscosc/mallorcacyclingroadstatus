<script lang="ts">
	import type { Incident, IncidentNote as Note } from '$lib/incidents';
	import IncidentList from '$lib/components/incident-list.svelte';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { DateTime } from 'luxon';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

	/** Today's verdict, then today's incidents and those coming up, for a road set or route. */
	let {
		status,
		notes,
		generatedAt,
		clearText,
		blockedText,
		upcomingText = m.status_upcoming()
	}: {
		status: { blocked: boolean; today: Incident[]; upcoming: Incident[] };
		notes: Record<string, Note>;
		generatedAt: string | null;
		clearText: string;
		blockedText: string;
		/** Heading over the incidents still to come. */
		upcomingText?: string;
	} = $props();
	const updated = $derived(
		generatedAt
			? DateTime.fromISO(generatedAt)
					.setZone('Europe/Madrid')
					.setLocale(getLocale())
					.toFormat('dd LLL HH:mm')
			: null
	);
</script>

<section class="flex flex-col gap-3 pb-8">
	<p
		role="status"
		class={[
			'flex items-center gap-2 text-lg font-semibold',
			status.today.length === 0
				? 'text-[#206743] dark:text-emerald-300'
				: 'text-[#a34412] dark:text-amber-200'
		]}
	>
		{#if status.today.length === 0}
			<CircleCheck class="size-5 shrink-0" />{clearText}
		{:else}
			<TriangleAlert class="size-5 shrink-0" />{status.blocked
				? blockedText
				: m.status_incidents_today({ count: status.today.length })}
		{/if}
	</p>
	{#if status.today.length}
		<IncidentList incidents={status.today} {notes} />
	{/if}
	{#if status.upcoming.length}
		<h2 class="pt-2 text-base font-semibold">{upcomingText}</h2>
		<IncidentList incidents={status.upcoming} {notes} />
	{/if}
	<p class="text-xs text-muted-foreground">
		{m.status_source()}{#if updated}{' · '}{m.footer_updated({ time: updated })}{/if}
	</p>
</section>
