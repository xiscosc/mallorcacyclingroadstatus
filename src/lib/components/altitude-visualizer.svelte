<script lang="ts">
	import type { RouteChecker } from '$lib/route-check.svelte';
	import type { IncidentNote as Note } from '$lib/incidents';
	import { nearestIndex, type Profile } from '$lib/elevation';
	import { statusFor } from '$lib/incident-status';
	import { theme } from '$lib/theme';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { DateTime } from 'luxon';
	import Mountain from '@lucide/svelte/icons/mountain';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Maximize2 from '@lucide/svelte/icons/maximize-2';
	import Minimize2 from '@lucide/svelte/icons/minimize-2';

	let {
		checker,
		notes,
		open = $bindable(true),
		class: className = ''
	}: {
		checker: RouteChecker;
		notes: Record<string, Note>;
		open?: boolean;
		class?: string;
	} = $props();

	let tall = $state(false);
	let width = $state(0);

	const profile = $derived(checker.profile);

	// Grade bands: one blue ramp, steeper = more ink. Validated as an ordinal ramp on the card
	// surface in both themes (dark flips the order so the steepest stays the most salient).
	const GRADE_STEPS = [0.03, 0.06, 0.09];
	const RAMP = {
		light: ['#84b9f3', '#338ced', '#1b64be', '#0e3d7e'],
		dark: ['#1757ac', '#257de0', '#6aabf1', '#b6d5f8']
	};
	const ramp = $derived($theme === 'dark' ? RAMP.dark : RAMP.light);
	const band = (grade: number) => GRADE_STEPS.filter((s) => grade >= s).length;
	const bandLabels = ['< 3 %', '3–6 %', '6–9 %', '≥ 9 %'];

	const M = { top: 26, right: 10, bottom: 20, left: 40 };
	const height = $derived(tall ? 300 : 150);
	const plotW = $derived(Math.max(0, width - M.left - M.right));
	const plotH = $derived(height - M.top - M.bottom);

	const nf = $derived(new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 0 }));
	const nf1 = $derived(new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }));
	const km = (meters: number) => nf1.format(meters / 1000);
	const pct = (grade: number) => nf1.format(grade * 100);

	/** Round numbers for the y axis: at most four gridlines. */
	function yDomain(p: Profile): { lo: number; hi: number; ticks: number[] } {
		const span = Math.max(50, p.maxM - p.minM);
		const step = [25, 50, 100, 200, 250, 500].find((s) => span / s <= 4) ?? 500;
		const lo = Math.max(0, Math.floor(p.minM / step) * step);
		const hi = Math.ceil((p.maxM + span * 0.05) / step) * step;
		const ticks: number[] = [];
		for (let t = lo; t <= hi; t += step) ticks.push(t);
		return { lo, hi, ticks };
	}

	const scale = $derived.by(() => {
		if (!profile || !plotW) return null;
		const { lo, hi, ticks } = yDomain(profile);
		const total = profile.distanceM;
		const x = (meters: number) => M.left + (meters / total) * plotW;
		const y = (elevation: number) => M.top + plotH - ((elevation - lo) / (hi - lo)) * plotH;
		const kmStep =
			[1, 2, 5, 10, 20, 25, 50, 100].find((s) => total / 1000 / s <= plotW / 70) ?? 100;
		const xTicks: number[] = [];
		for (let k = 0; k * 1000 <= total; k += kmStep) xTicks.push(k * 1000);
		return { x, y, yTicks: ticks, xTicks };
	});

	/** One filled path per run of samples in the same grade band. */
	const areas = $derived.by(() => {
		if (!profile || !scale) return [];
		const { samples } = profile;
		const base = M.top + plotH;
		const out: { key: string; band: number; d: string }[] = [];
		let from = 0;
		for (let i = 1; i <= samples.length; i++) {
			if (i < samples.length && band(samples[i].grade) === band(samples[from].grade)) continue;
			const to = Math.min(i, samples.length - 1);
			const pts = samples
				.slice(from, to + 1)
				.map((s) => `${scale.x(s.distanceM).toFixed(1)},${scale.y(s.elevationM).toFixed(1)}`);
			const x0 = scale.x(samples[from].distanceM).toFixed(1);
			const x1 = scale.x(samples[to].distanceM).toFixed(1);
			out.push({
				key: `${from}`,
				band: band(samples[from].grade),
				d: `M${x0},${base} L${pts.join(' L')} L${x1},${base} Z`
			});
			from = i;
		}
		return out;
	});

	const outline = $derived(
		profile && scale
			? 'M' +
					profile.samples
						.map((s) => `${scale.x(s.distanceM).toFixed(1)},${scale.y(s.elevationM).toFixed(1)}`)
						.join(' L')
			: ''
	);

	/** Closure bands, in track distance. Narrow ones get a 6 px hit area. */
	const bands = $derived.by(() => {
		if (!profile || !scale) return [];
		const { distances } = profile;
		return checker.spans
			.filter(({ incident }) => checker.onRideDate(incident))
			.flatMap(({ incident, spans }) =>
				spans.map(([a, b], i) => {
					const x0 = scale.x(distances[a]);
					const x1 = scale.x(distances[b]);
					const mid = (x0 + x1) / 2;
					const w = Math.max(6, x1 - x0);
					return {
						key: `${incident.id}-${i}`,
						incident,
						status: statusFor(incident),
						x: mid - w / 2,
						w
					};
				})
			);
	});

	const climbs = $derived(
		profile && scale
			? profile.climbs.map((c) => ({
					...c,
					x0: scale.x(c.startM),
					x1: scale.x(c.endM),
					yTop: scale.y(c.topM)
				}))
			: []
	);

	// The cursor follows the shared hover index, so the map can drive it too.
	const cursor = $derived.by(() => {
		if (!profile || !scale || checker.hoverIndex === null) return null;
		const meters = profile.distances[checker.hoverIndex] ?? 0;
		const i = Math.min(profile.samples.length - 1, Math.round(meters / profile.step));
		const s = profile.samples[i];
		return { x: scale.x(meters), y: scale.y(s.elevationM), sample: s, meters };
	});
	const cursorBand = $derived(
		cursor ? bands.find((b) => cursor.x >= b.x && cursor.x <= b.x + b.w) : undefined
	);

	function onPointer(event: PointerEvent) {
		if (!profile || !plotW) return;
		const rect = (event.currentTarget as SVGElement).getBoundingClientRect();
		const px = event.clientX - rect.left - M.left;
		const meters = Math.min(1, Math.max(0, px / plotW)) * profile.distanceM;
		checker.hoverIndex = nearestIndex(profile.distances, meters);
	}

	const fmtDate = (d: Date | undefined) =>
		d
			? DateTime.fromJSDate(d)
					.setZone('Europe/Madrid')
					.setLocale(getLocale())
					.toFormat('dd LLL HH:mm')
			: '—';
</script>

{#if profile}
	<section
		class={[
			'rounded-[10px] bg-card text-card-foreground shadow-sm md:border',
			'border-t md:border-t',
			className
		]}
		aria-label={m.altitude_title()}
	>
		<header class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-xs">
			<span class="flex items-center gap-1.5 text-sm font-semibold">
				<Mountain class="size-4" />
				{m.altitude_title()}
			</span>
			<span class="flex flex-wrap gap-x-3 text-muted-foreground">
				<span><strong class="text-foreground">{km(profile.distanceM)}</strong> km</span>
				<span>↑ <strong class="text-foreground">{nf.format(profile.gainM)}</strong> m</span>
				<span class="max-sm:hidden"
					>↓ <strong class="text-foreground">{nf.format(profile.lossM)}</strong> m</span
				>
				<span>
					{m.altitude_highest()} <strong class="text-foreground">{nf.format(profile.maxM)}</strong> m
				</span>
			</span>
			<span class="ml-auto flex items-center gap-1">
				{#if open}
					<button
						type="button"
						class="hidden rounded-md p-1 opacity-70 hover:bg-muted hover:opacity-100 md:block"
						onclick={() => (tall = !tall)}
						aria-label={tall ? m.altitude_shrink() : m.altitude_expand()}
						title={tall ? m.altitude_shrink() : m.altitude_expand()}
					>
						{#if tall}<Minimize2 class="size-4" />{:else}<Maximize2 class="size-4" />{/if}
					</button>
				{/if}
				<button
					type="button"
					class="rounded-md p-1 opacity-70 hover:bg-muted hover:opacity-100"
					onclick={() => (open = !open)}
					aria-expanded={open}
					aria-label={open ? m.altitude_hide() : m.altitude_show()}
					title={open ? m.altitude_hide() : m.altitude_show()}
				>
					{#if open}<ChevronDown class="size-4" />{:else}<ChevronUp class="size-4" />{/if}
				</button>
			</span>
		</header>

		{#if open}
			<div class="relative px-1" bind:clientWidth={width}>
				{#if scale}
					<svg
						{width}
						{height}
						class="block touch-none select-none"
						role="img"
						aria-label={m.altitude_chart_label({
							km: km(profile.distanceM),
							gain: nf.format(profile.gainM),
							max: nf.format(profile.maxM)
						})}
						onpointermove={onPointer}
						onpointerdown={onPointer}
						onpointerleave={() => (checker.hoverIndex = null)}
					>
						{#each scale.yTicks as t (t)}
							<line
								x1={M.left}
								x2={M.left + plotW}
								y1={scale.y(t)}
								y2={scale.y(t)}
								class="stroke-border"
								stroke-width="1"
							/>
							<text
								x={M.left - 6}
								y={scale.y(t)}
								text-anchor="end"
								dominant-baseline="middle"
								class="fill-muted-foreground text-[10px]">{nf.format(t)}</text
							>
						{/each}
						{#each scale.xTicks as t (t)}
							<text
								x={scale.x(t)}
								y={height - 5}
								text-anchor="middle"
								class="fill-muted-foreground text-[10px]">{km(t)}</text
							>
						{/each}

						{#each bands as b (b.key)}
							<rect
								x={b.x}
								y={M.top}
								width={b.w}
								height={plotH}
								fill={b.status.color}
								opacity="0.14"
							/>
						{/each}

						{#each areas as a (a.key)}
							<path d={a.d} fill={ramp[a.band]} />
						{/each}
						<path d={outline} fill="none" class="stroke-foreground/60" stroke-width="1.5" />

						{#each bands as b (b.key)}
							<rect x={b.x} y={M.top - 8} width={b.w} height="5" rx="2" fill={b.status.color} />
						{/each}

						{#each climbs as c (c.from)}
							{@const wide = c.x1 - c.x0 >= 96}
							<path
								d="M{c.x0},{c.yTop - 4} V{c.yTop - 8} H{c.x1} V{c.yTop - 4}"
								fill="none"
								class="stroke-foreground/50"
								stroke-width="1"
							/>
							{#if wide}
								<text
									x={(c.x0 + c.x1) / 2}
									y={c.yTop - 11}
									text-anchor="middle"
									class="fill-foreground text-[10px] font-semibold"
									>{km(c.lengthM)} km · {pct(c.avgGrade)} %</text
								>
							{/if}
						{/each}

						{#if cursor}
							<line
								x1={cursor.x}
								x2={cursor.x}
								y1={M.top}
								y2={M.top + plotH}
								class="stroke-foreground"
								stroke-width="1"
							/>
							<circle
								cx={cursor.x}
								cy={cursor.y}
								r="4"
								class="fill-foreground stroke-card"
								stroke-width="2"
							/>
						{/if}
					</svg>

					{#if cursor}
						<div
							class="pointer-events-none absolute top-1 z-10 max-w-64 rounded-md border bg-popover px-2 py-1.5 text-[11px] leading-snug text-popover-foreground shadow-md"
							style:left="{Math.min(Math.max(cursor.x - 60, 4), width - 200)}px"
						>
							<div class="flex gap-2 whitespace-nowrap">
								<span><strong>{nf.format(cursor.sample.elevationM)}</strong> m</span>
								<span><strong>{pct(cursor.sample.grade)}</strong> %</span>
								<span class="text-muted-foreground">km {km(cursor.meters)}</span>
							</div>
							{#if cursorBand}
								{@const inc = cursorBand.incident}
								{@const summary = inc.noteId
									? notes[inc.noteId]?.summary?.[getLocale()]
									: undefined}
								<div class="mt-1 flex items-center gap-1.5 border-t pt-1">
									<span
										class="inline-block h-0.5 w-3 shrink-0 rounded"
										style:background-color={cursorBand.status.color}
									></span>
									<strong>{inc.roadName}</strong>
									<span>{cursorBand.status.description()}</span>
								</div>
								<div class="text-muted-foreground">
									{fmtDate(inc.startDate)} → {fmtDate(inc.endDate)}
								</div>
								{#if summary}<div>{summary}</div>{/if}
							{/if}
						</div>
					{/if}
				{/if}
			</div>

			<footer
				class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 pt-1 pb-2 text-[10px] text-muted-foreground"
			>
				<span>{m.altitude_grade()}</span>
				{#each bandLabels as label, i (label)}
					<span class="flex items-center gap-1">
						<span class="inline-block size-2.5 rounded-sm" style:background-color={ramp[i]}></span>
						{label}
					</span>
				{/each}
			</footer>

			<!-- The climbs as text: the chart's labels only fit on wide climbs. -->
			{#if profile.climbs.length}
				<details class={['px-3 pb-2 text-xs', !tall && 'md:sr-only']}>
					<summary class="cursor-pointer font-medium">
						{m.altitude_climbs({ count: profile.climbs.length })}
					</summary>
					<ol class="mt-1 flex flex-col gap-0.5">
						{#each profile.climbs as c (c.from)}
							<li>
								{m.altitude_climb_row({
									from: km(c.startM),
									length: km(c.lengthM),
									gain: nf.format(c.gainM),
									avg: pct(c.avgGrade),
									max: pct(c.maxGrade),
									top: nf.format(c.topM)
								})}
							</li>
						{/each}
					</ol>
				</details>
			{/if}
		{/if}
	</section>
{/if}
