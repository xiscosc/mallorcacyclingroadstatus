<script lang="ts">
	import type { RouteChecker } from '$lib/route-check.svelte';
	import * as Alert from '$lib/components/ui/alert';
	import { Badge } from '$lib/components/ui/badge';
	import { m } from '$lib/paraglide/messages';
	import { DateTime } from 'luxon';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import Bus from '@lucide/svelte/icons/bus';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Clock from '@lucide/svelte/icons/clock';
	import X from '@lucide/svelte/icons/x';
	import Plus from '@lucide/svelte/icons/plus';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Share2 from '@lucide/svelte/icons/share-2';
	import Mountain from '@lucide/svelte/icons/mountain';
	import RouteWeather from '$lib/components/route-weather.svelte';
	import ShareDialog from '$lib/components/share-dialog.svelte';
	import { page } from '$app/state';
	import { Input } from '$lib/components/ui/input';
	import { Button } from '$lib/components/ui/button';
	import { tick } from 'svelte';
	import PoweredByStrava from '$lib/components/powered-by-strava.svelte';
	import { getLocale } from '$lib/paraglide/runtime';
	import { isMallorcaRunsUrl, type Incident, type IncidentNote as Note } from '$lib/incidents';
	import MallorcaRunsLink from '$lib/components/mallorca-runs-link.svelte';

	let {
		checker,
		notes,
		turnstileSiteKey,
		altitudeOpen = $bindable(true)
	}: {
		checker: RouteChecker;
		notes: Record<string, Note>;
		turnstileSiteKey: string;
		/** Whether the altitude panel by the map is open; the banner can reopen it. */
		altitudeOpen?: boolean;
	} = $props();

	const nf = $derived(new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 0 }));
	const nf1 = $derived(new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }));

	const VISIBLE_EVENTS = 3;
	let expanded = $state(false);
	const today = DateTime.now().setZone('Europe/Madrid').toISODate();
	let dateInput = $state<HTMLInputElement | null>(null);

	// The input only appears once a date is set: an empty one shows today's date in
	// Safari without filtering anything. Start from today and open the native picker.
	async function pickRideDate() {
		checker.rideDate = today ?? '';
		await tick();
		try {
			dateInput?.showPicker();
		} catch {
			dateInput?.focus(); // showPicker is missing or blocked: the field is still there to tap
		}
	}

	const affected = $derived((checker.affected ?? []).filter(checker.onRideDate));

	const toZoned = (d: Date) =>
		DateTime.fromJSDate(d).setZone('Europe/Madrid').setLocale(getLocale());
	const fmt = (d: Date | undefined) => (d ? toZoned(d).toFormat('dd LLL HH:mm') : '—');
	const fmtRange = (a: Date | undefined, b: Date | undefined) => {
		if (!a && !b) return null;
		if (a && b && toZoned(a).hasSame(toZoned(b), 'day'))
			return `${fmt(a)}–${toZoned(b).toFormat('HH:mm')}`;
		return `${fmt(a)} → ${fmt(b)}`;
	};

	type Window = Pick<
		Incident,
		| 'startDate'
		| 'endDate'
		| 'isClosed'
		| 'isRestricted'
		| 'hasTrafficCuts'
		| 'onlyClosedOnWeekDays'
	> & { status: string; roads: string[] };
	type EventGroup = { key: string; note?: Note; windows: Window[]; sameStatus: boolean };

	// One card per event (shared note), one row per time window listing its roads: an event
	// spanning several roads and days otherwise repeats the same card once per road stretch.
	const groups = $derived.by(() => {
		// Local scratch map, rebuilt on every run.
		const byEvent = new Map<string, { note?: Note; windows: Map<string, Window> }>();
		for (const inc of affected) {
			const key = inc.noteId ?? inc.id;
			let group = byEvent.get(key);
			if (!group) {
				group = { note: inc.noteId ? notes[inc.noteId] : undefined, windows: new Map() };
				byEvent.set(key, group);
			}
			const status = `${inc.isClosed}|${inc.isRestricted}|${inc.hasTrafficCuts}|${inc.onlyClosedOnWeekDays}`;
			const windowKey = `${inc.startDate?.getTime()}|${inc.endDate?.getTime()}|${status}`;
			const window = group.windows.get(windowKey);
			if (!window) group.windows.set(windowKey, { ...inc, status, roads: [inc.roadName] });
			else if (!window.roads.includes(inc.roadName)) window.roads.push(inc.roadName);
		}
		return [...byEvent].map(([key, { note, windows }]): EventGroup => {
			const sorted = [...windows.values()].sort(
				(a, b) => (a.startDate?.getTime() ?? 0) - (b.startDate?.getTime() ?? 0)
			);
			return {
				key,
				note,
				windows: sorted,
				sameStatus: new Set(sorted.map((w) => w.status)).size === 1
			};
		});
	});
	const statusText = $derived(
		affected.length === 0
			? m.banner_route_clear()
			: groups.length === 1
				? m.banner_route_incidents_one({ count: 1 })
				: m.banner_route_incidents_other({ count: groups.length })
	);

	// The OS share sheet only: browsers without it (e.g. desktop Firefox) don't get the button.
	// Not on a share page either: a shared route isn't re-shared.
	const canShare = $derived(
		typeof navigator !== 'undefined' && 'share' in navigator && page.route.id !== '/share/[id]'
	);
	let shareOpen = $state(false);

	const visibleGroups = $derived(expanded ? groups : groups.slice(0, VISIBLE_EVENTS));

	const uniqueRoadNames = (incidents: { roadName: string }[]) =>
		[...new Set(incidents.map((i) => i.roadName))].join(', ');
</script>

{#snippet statusBadges(w: Window)}
	{#if w.isClosed}
		<Badge variant="destructive">{m.badge_closed()}</Badge>
	{:else if w.isRestricted}
		<Badge variant="secondary">{m.badge_restricted()}</Badge>
	{:else if w.hasTrafficCuts}
		<Badge variant="secondary">{m.badge_traffic_cuts()}</Badge>
	{/if}
	{#if w.onlyClosedOnWeekDays}
		<Badge variant="secondary">{m.badge_weekdays_only()}</Badge>
	{/if}
{/snippet}

{#if checker.error}
	<Alert.Root variant="destructive" class="relative pr-10">
		<X class="size-4" />
		<Alert.Title>{m.banner_route_error_title()}</Alert.Title>
		<Alert.Description>{checker.error}</Alert.Description>
		<button
			type="button"
			onclick={checker.clear}
			aria-label={m.banner_dismiss()}
			class="absolute top-2 right-2 rounded-md p-1 opacity-70 transition-opacity hover:opacity-100"
		>
			<X class="size-3.5" />
		</button>
	</Alert.Root>
{:else if checker.track && checker.affected}
	{@const ok = affected.length === 0}
	{@const busOnly = (checker.busOnly ?? []).filter(checker.onRideDate)}
	{@const anyHits = checker.affected.length + (checker.busOnly?.length ?? 0) > 0}
	<section class="relative min-w-0 text-sm wrap-anywhere">
		<h2 class="pr-10 text-lg leading-tight font-semibold tracking-tight">
			{checker.track.name || m.banner_route_unnamed()}
		</h2>
		<button
			type="button"
			onclick={checker.clear}
			aria-label={m.banner_clear_route()}
			class="absolute -top-1 right-0 grid size-8 place-items-center rounded-full border hover:bg-muted"
		>
			<X class="size-4" />
		</button>
		<p
			role="status"
			class={[
				'mt-3 flex items-center gap-1.5 font-medium',
				ok ? 'text-[#206743] dark:text-emerald-300' : 'text-[#a34412] dark:text-amber-200'
			]}
		>
			{#if ok}
				<CircleCheck class="size-4 shrink-0" />
			{:else}
				<TriangleAlert class="size-4 shrink-0" />
			{/if}
			{statusText}
		</p>
		{#if checker.profile}
			{@const p = checker.profile}
			<p class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
				<span><strong class="text-foreground">{nf1.format(p.distanceM / 1000)}</strong> km</span>
				<span>↑ <strong class="text-foreground">{nf.format(p.gainM)}</strong> m</span>
				<span>
					{m.altitude_highest()} <strong class="text-foreground">{nf.format(p.maxM)}</strong> m
				</span>
				{#if !altitudeOpen}
					<button
						type="button"
						onclick={() => (altitudeOpen = true)}
						class="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-2"
					>
						<Mountain class="size-3.5" />
						{m.altitude_show()}
					</button>
				{/if}
			</p>
		{/if}
		<div class="mt-2 flex flex-wrap items-center gap-2 empty:hidden">
			{#if checker.routeHidden}
				<span class="basis-full text-xs opacity-80">{m.share_strava_disclaimer()}</span>
			{/if}
			{#if checker.stravaRouteId}
				<!-- Strava's guidelines require a link back to the source, with this exact (untranslated) text. -->
				<a
					href="https://www.strava.com/routes/{checker.stravaRouteId}"
					target="_blank"
					rel="noopener noreferrer"
					class="inline-flex items-center gap-1 text-xs font-bold text-[#FC5200]! underline underline-offset-2"
				>
					View on Strava
					<ExternalLink class="size-3" />
				</a>
			{/if}
			{#if canShare}
				<Button
					variant="outline"
					size="xs"
					onclick={() => (shareOpen = true)}
					class="text-foreground"
				>
					<Share2 />
					{m.share_button()}
				</Button>
			{/if}
		</div>

		{#if !checker.routeHidden || anyHits}
			{#if checker.rideDate}
				<div class="mt-3 flex items-center gap-2 text-sm font-medium text-foreground">
					<label class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
						<CalendarDays class="size-4 shrink-0" />
						{m.banner_ride_date()}
						<Input
							type="date"
							bind:ref={dateInput}
							bind:value={checker.rideDate}
							min={today}
							required
							class="min-w-36 flex-1 bg-card"
						/>
					</label>
					<button
						type="button"
						onclick={() => (checker.rideDate = '')}
						aria-label={m.banner_clear_ride_date()}
						title={m.banner_clear_ride_date()}
						class="rounded-md p-1 opacity-70 transition-opacity hover:opacity-100"
					>
						<X class="size-4" />
					</button>
				</div>
			{:else}
				<Button
					variant="outline"
					onclick={pickRideDate}
					class="mt-3 h-auto min-h-10 w-full whitespace-normal text-foreground"
				>
					<CalendarDays />
					{m.banner_pick_ride_date()}
				</Button>
			{/if}
			{#if anyHits}
				<p class="mt-1.5 text-xs text-muted-foreground">
					{m.banner_data_disclaimer()}
				</p>
			{/if}
		{/if}
		<RouteWeather {checker} />

		{#if !ok}
			<ul class="mt-3 flex flex-col divide-y rounded-md border bg-background/70 text-foreground">
				{#each visibleGroups as group (group.key)}
					{@const summary = group.note?.summary?.[getLocale()]}
					{@const partner = isMallorcaRunsUrl(group.note?.url)}
					<li class="flex flex-col gap-1.5 px-3 py-2.5">
						<div class="flex flex-col items-start gap-1 empty:hidden">
							<div class="flex min-w-0 flex-col gap-0.5">
								{#if summary}
									<p class="font-semibold">{summary}</p>
								{/if}
								{#if group.note?.url && !partner}
									<a
										href={group.note.url}
										target="_blank"
										rel="noopener noreferrer"
										class="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground underline underline-offset-2"
									>
										<span class="line-clamp-2">{group.note.eventName ?? m.more_info()}</span>
										<ExternalLink class="size-3 shrink-0" />
									</a>
								{:else if group.note?.eventName}
									<span class="text-xs text-muted-foreground">{group.note.eventName}</span>
								{/if}
								{#if !summary && group.note?.text}
									<!-- No summary (generation failed): show the source's own words, trimmed. -->
									<p lang="ca" class="line-clamp-3 text-xs whitespace-pre-line opacity-80">
										{group.note.text}
									</p>
								{/if}
								{#if group.note?.url && partner}
									<MallorcaRunsLink href={group.note.url} placement="race_banner" class="mt-1" />
								{/if}
							</div>
							{#if group.sameStatus}
								<div class="flex shrink-0 flex-wrap justify-end gap-1">
									{@render statusBadges(group.windows[0])}
								</div>
							{/if}
						</div>
						{#each group.windows as w (w.status + w.startDate?.getTime() + w.endDate?.getTime())}
							<div class="flex flex-col gap-0.5">
								<div class="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
									<Clock class="size-3" />
									<span>{fmtRange(w.startDate, w.endDate) ?? '—'}</span>
									{#if !group.sameStatus}
										{@render statusBadges(w)}
									{/if}
								</div>
								<p class="flex flex-wrap gap-x-1.5 text-sm font-medium">
									{#each w.roads as road, i (road)}
										<span class="whitespace-nowrap">
											{road}
											{#if i < w.roads.length - 1}<span class="text-muted-foreground">·</span>{/if}
										</span>
									{/each}
								</p>
							</div>
						{/each}
					</li>
				{/each}
				{#if groups.length > VISIBLE_EVENTS && !expanded}
					<li>
						<button
							type="button"
							onclick={() => (expanded = true)}
							class="flex w-full items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold hover:bg-muted/50"
						>
							<Plus class="size-3.5" />
							{m.banner_show_more({ count: groups.length - VISIBLE_EVENTS })}
						</button>
					</li>
				{/if}
			</ul>
		{/if}

		{#if busOnly.length > 0}
			<div
				class="mt-3 flex items-start gap-2 rounded-md border bg-background/70 px-3 py-2 text-foreground"
			>
				<Bus class="mt-0.5 size-4 shrink-0" />
				<p class="text-sm">
					{#if busOnly.length === 1}
						{m.banner_bus_only_note_one({ roads: uniqueRoadNames(busOnly) })}
					{:else}
						{m.banner_bus_only_note_other({ roads: uniqueRoadNames(busOnly) })}
					{/if}
				</p>
			</div>
		{/if}

		{#if checker.stravaRouteId}
			<PoweredByStrava class="mt-3 justify-end" />
		{/if}
	</section>
{/if}

{#if canShare}
	<ShareDialog
		bind:open={shareOpen}
		{checker}
		text="{checker.track?.name ?? m.banner_route_unnamed()}: {statusText}"
		{turnstileSiteKey}
	/>
{/if}
