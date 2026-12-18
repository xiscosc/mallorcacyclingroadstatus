<script lang="ts">
	import { formatOneDecimal, formatWhole } from '$lib/format';
	import { m } from '$lib/paraglide/messages';

	let {
		stats
	}: {
		stats: { distanceM: number; gainM: number; maxM: number; avgGrade: number; maxGrade: number };
	} = $props();
</script>

<dl class="flex flex-wrap gap-x-5 gap-y-1 text-sm">
	<div class="flex gap-1">
		<dt class="text-muted-foreground">{m.climb_length()}</dt>
		<dd class="font-semibold">{formatOneDecimal(stats.distanceM / 1000)} km</dd>
	</div>
	<div class="flex gap-1">
		<dt class="text-muted-foreground">{m.climb_gain()}</dt>
		<dd class="font-semibold">{formatWhole(stats.gainM)} m</dd>
	</div>
	<div class="flex gap-1">
		<dt class="text-muted-foreground">{m.climb_avg_grade()}</dt>
		<dd class="font-semibold">{formatOneDecimal(stats.avgGrade * 100)} %</dd>
	</div>
	<div class="flex gap-1">
		<dt class="text-muted-foreground">{m.climb_max_grade()}</dt>
		<dd class="font-semibold">{formatOneDecimal(stats.maxGrade * 100)} %</dd>
	</div>
	<div class="flex gap-1">
		<dt class="text-muted-foreground">{m.climb_top()}</dt>
		<dd class="font-semibold">{formatWhole(stats.maxM)} m</dd>
	</div>
</dl>
