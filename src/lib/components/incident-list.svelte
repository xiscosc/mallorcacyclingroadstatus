<script lang="ts">
	import type { Incident, IncidentNote as Note } from '$lib/incidents';
	import { statusFor } from '$lib/incident-status';
	import IncidentNote from '$lib/components/incident-note.svelte';
	import { getLocale } from '$lib/paraglide/runtime';
	import { m } from '$lib/paraglide/messages';
	import { DateTime } from 'luxon';

	/** Incidents as a plain list: status, road, dates and the condensed note. */
	let { incidents, notes }: { incidents: Incident[]; notes: Record<string, Note> } = $props();
	const fmt = (d: Date | undefined) =>
		d
			? DateTime.fromJSDate(d)
					.setZone('Europe/Madrid')
					.setLocale(getLocale())
					.toFormat('dd LLL HH:mm')
			: '—';
</script>

<ul class="flex flex-col divide-y rounded-md border text-sm text-foreground">
	{#each incidents as incident (incident.id)}
		{@const status = statusFor(incident)}
		{@const Icon = status.icon}
		<li class="flex flex-col gap-1 px-3 py-2.5">
			<div class="flex flex-wrap items-center gap-1.5">
				<Icon class="size-4" color={status.color} />
				<strong>{incident.roadName}</strong>
				<span>{status.label()}</span>
				{#if incident.onlyClosedOnWeekDays}
					<span class="text-muted-foreground">· {m.tooltip_weekdays_only()}</span>
				{/if}
			</div>
			<div class="text-xs text-muted-foreground">
				{fmt(incident.startDate)} → {fmt(incident.endDate)}
			</div>
			<IncidentNote note={incident.noteId ? notes[incident.noteId] : undefined} class="text-xs" />
		</li>
	{/each}
</ul>
