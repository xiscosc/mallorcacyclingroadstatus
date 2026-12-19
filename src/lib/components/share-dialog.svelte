<script lang="ts">
	import { deserialize } from '$app/forms';
	import { pageHref } from '$lib/paths';
	import { page } from '$app/state';
	import * as Dialog from '$lib/components/ui/dialog';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import type { RouteChecker } from '$lib/route-check.svelte';
	import { m } from '$lib/paraglide/messages';
	import { toStoredShare } from '$lib/share';
	import { waitForTurnstile } from '$lib/turnstile';
	import Copy from '@lucide/svelte/icons/copy';

	let {
		open = $bindable(false),
		checker,
		text,
		turnstileSiteKey
	}: {
		open: boolean;
		checker: RouteChecker;
		/** Message sent along with the link. */
		text: string;
		turnstileSiteKey: string;
	} = $props();

	let url = $state('');
	let error = $state('');
	let widget = $state<HTMLDivElement | null>(null);

	// Called by Turnstile once it passes. The link then waits for a tap on the button,
	// because the OS share sheet only opens from a user gesture.
	async function save(token: string) {
		if (!checker.track) return;
		const form = new FormData();
		form.set('cf-turnstile-response', token);
		form.set(
			'share',
			JSON.stringify(toStoredShare(checker.track, checker.rideDate, checker.stravaRouteId))
		);
		try {
			const res = await fetch('?/share', { method: 'POST', body: form });
			const result = deserialize(await res.text());
			const id = result.type === 'success' ? result.data?.id : undefined;
			if (typeof id === 'string') url = `${page.url.origin}${pageHref('/share/[id]', { id })}`;
			else error = m.share_error();
		} catch {
			error = m.share_error();
		}
	}

	$effect(() => {
		if (!open || !widget || !turnstileSiteKey) return;
		const container = widget;
		let cancelled = false;
		let widgetId: string | undefined;
		waitForTurnstile().then((ts) => {
			if (cancelled) return;
			widgetId = ts.render(container, {
				sitekey: turnstileSiteKey,
				callback: save,
				'error-callback': () => (error = m.share_error())
			});
		});
		return () => {
			cancelled = true;
			if (widgetId) window.turnstile?.remove(widgetId);
		};
	});

	// Each opening starts over: a fresh Turnstile check and a new link.
	function reset(isOpen: boolean) {
		if (isOpen) return;
		url = '';
		error = '';
	}

	function shareLink() {
		const title = checker.track?.name ?? m.banner_route_unnamed();
		// Rejects with AbortError when the user closes the share sheet: nothing to do.
		navigator.share({ title, text, url }).catch(() => {});
	}
</script>

<Dialog.Root bind:open onOpenChangeComplete={reset}>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>{m.share_dialog_title()}</Dialog.Title>
			<Dialog.Description>{m.share_dialog_expiry()}</Dialog.Description>
		</Dialog.Header>
		{#if url}
			<Input readonly value={url} onfocus={(e) => e.currentTarget.select()} />
			<Dialog.Footer>
				<Button onclick={shareLink}>
					<Copy />
					{m.share_dialog_copy()}
				</Button>
			</Dialog.Footer>
		{:else if error}
			<p class="text-sm text-destructive">{error}</p>
		{:else}
			<div bind:this={widget}></div>
		{/if}
	</Dialog.Content>
</Dialog.Root>
