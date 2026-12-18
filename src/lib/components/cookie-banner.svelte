<script lang="ts">
	import { resolve } from '$app/paths';
	import { acceptCookies, analytics, declineCookies } from '$lib/analytics/client.svelte';
	import { Button } from '$lib/components/ui/button';
	import { m } from '$lib/paraglide/messages';
</script>

{#if analytics.consent === 'pending'}
	<div
		role="region"
		aria-label={m.cookie_banner_label()}
		class="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-50 rounded-xl border bg-background p-4 text-sm shadow-lg sm:right-4 sm:bottom-4 sm:left-auto sm:max-w-sm"
	>
		<p class="text-muted-foreground">
			{m.cookie_banner_text()}
			<a
				href={`${resolve('/support')}#privacy`}
				class="underline underline-offset-2 hover:text-foreground">{m.cookie_banner_more()}</a
			>
		</p>
		<div class="mt-3 flex justify-end gap-2">
			<Button variant="outline" size="sm" onclick={declineCookies}
				>{m.cookie_banner_decline()}</Button
			>
			<Button size="sm" onclick={acceptCookies}>{m.cookie_banner_accept()}</Button>
		</div>
	</div>
{/if}
