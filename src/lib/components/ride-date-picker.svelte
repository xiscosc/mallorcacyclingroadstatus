<script lang="ts">
	import type { RouteChecker } from '$lib/route-check.svelte';
	import { Input } from '$lib/components/ui/input';
	import { Button } from '$lib/components/ui/button';
	import { m } from '$lib/paraglide/messages';
	import { todayIso } from '$lib/weather';
	import { tick } from 'svelte';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import X from '@lucide/svelte/icons/x';

	/** Picks the ride day, which refilters the checker's closures and its weather. */
	let { checker, class: className }: { checker: RouteChecker; class?: string } = $props();

	const today = todayIso();
	let dateInput = $state<HTMLInputElement | null>(null);

	// The input only appears once a date is set: an empty one shows today's date in
	// Safari without filtering anything. Start from today and open the native picker.
	async function pickRideDate() {
		checker.rideDate = today;
		await tick();
		try {
			dateInput?.showPicker();
		} catch {
			dateInput?.focus(); // showPicker is missing or blocked: the field is still there to tap
		}
	}
</script>

{#if checker.rideDate}
	<div class={['flex items-center gap-2 text-sm font-medium text-foreground', className]}>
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
		class={['h-auto min-h-10 w-full whitespace-normal text-foreground', className]}
	>
		<CalendarDays />
		{m.banner_pick_ride_date()}
	</Button>
{/if}
