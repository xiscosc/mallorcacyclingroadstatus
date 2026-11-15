/** Resolves once Turnstile's script (loaded in `route-check-menu.svelte`) is ready. */
export function waitForTurnstile(): Promise<TurnstileWidget> {
	return new Promise((resolve) => {
		if (window.turnstile) return resolve(window.turnstile);
		const iv = setInterval(() => {
			if (window.turnstile) {
				clearInterval(iv);
				resolve(window.turnstile);
			}
		}, 50);
	});
}
