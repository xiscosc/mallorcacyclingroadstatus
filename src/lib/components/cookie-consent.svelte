<script lang="ts">
	import { pageHref } from '$lib/paths';
	import { acceptCookies, analytics, declineCookies } from '$lib/analytics/client.svelte';
	import { Button } from '$lib/components/ui/button';
	import { m } from '$lib/paraglide/messages';
</script>

<!-- Covers the map, blurred, until the visitor answers; Accept and Decline weigh the same. -->
{#if analytics.consent === 'pending'}
	<div class="absolute inset-0 z-20 flex items-center justify-center p-4 backdrop-blur-md">
		<section
			aria-labelledby="cookie-consent-title"
			class="w-full max-w-sm rounded-xl border bg-background p-4 shadow-lg"
		>
			<h2 id="cookie-consent-title" class="font-medium">{m.cookie_consent_title()}</h2>
			<p class="mt-1 text-sm text-muted-foreground">
				{m.cookie_consent_text()}
				<a
					href={`${pageHref('/support')}#privacy`}
					class="underline underline-offset-2 hover:text-foreground">{m.cookie_consent_more()}</a
				>
			</p>
			<div class="mt-4 grid grid-cols-2 gap-2">
				<Button variant="outline" onclick={declineCookies}>{m.cookie_consent_decline()}</Button>
				<Button variant="outline" onclick={acceptCookies}>{m.cookie_consent_accept()}</Button>
			</div>
		</section>
	</div>
{/if}
