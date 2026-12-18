<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';

	let {
		stats
	}: {
		stats: { distanceM: number; gainM: number; maxM: number; avgGrade: number; maxGrade: number };
	} = $props();
	const nf = $derived(new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 0 }));
	const nf1 = $derived(new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }));
</script>

<dl class="flex flex-wrap gap-x-5 gap-y-1 text-sm">
	<div class="flex gap-1">
		<dt class="text-muted-foreground">{m.climb_length()}</dt>
		<dd class="font-semibold">{nf1.format(stats.distanceM / 1000)} km</dd>
	</div>
	<div class="flex gap-1">
		<dt class="text-muted-foreground">{m.climb_gain()}</dt>
		<dd class="font-semibold">{nf.format(stats.gainM)} m</dd>
	</div>
	<div class="flex gap-1">
		<dt class="text-muted-foreground">{m.climb_avg_grade()}</dt>
		<dd class="font-semibold">{nf1.format(stats.avgGrade * 100)} %</dd>
	</div>
	<div class="flex gap-1">
		<dt class="text-muted-foreground">{m.climb_max_grade()}</dt>
		<dd class="font-semibold">{nf1.format(stats.maxGrade * 100)} %</dd>
	</div>
	<div class="flex gap-1">
		<dt class="text-muted-foreground">{m.climb_top()}</dt>
		<dd class="font-semibold">{nf.format(stats.maxM)} m</dd>
	</div>
</dl>
