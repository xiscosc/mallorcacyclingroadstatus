import { derived, writable, type Readable, type Writable } from 'svelte/store';
import { browser } from '$app/environment';

/** What the page is drawn in. */
export type Theme = 'light' | 'dark';
/** What the visitor picked: follow the device, or a fixed theme. */
export type ThemePreference = 'system' | Theme;

export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];

// Not `theme`: the old toggle wrote that key on every visit, picked or not.
const STORAGE_KEY = 'theme-preference';
const DARK_QUERY = '(prefers-color-scheme: dark)';

function readPreference(): ThemePreference {
	if (!browser) return 'system';
	try {
		const stored = localStorage.getItem(STORAGE_KEY);
		return stored === 'light' || stored === 'dark' ? stored : 'system';
	} catch {
		return 'system';
	}
}

function deviceTheme(): Readable<Theme> {
	if (!browser) return writable<Theme>('dark');
	const media = window.matchMedia(DARK_QUERY);
	const store = writable<Theme>(media.matches ? 'dark' : 'light');
	media.addEventListener('change', (e) => store.set(e.matches ? 'dark' : 'light'));
	return store;
}

export const themePreference: Writable<ThemePreference> = writable(readPreference());

/** The resolved theme: the picked one, or the device's while on `system`. */
export const theme: Readable<Theme> = derived(
	[themePreference, deviceTheme()],
	([preference, device]) => (preference === 'system' ? device : preference)
);

if (browser) {
	try {
		localStorage.removeItem('theme');
	} catch {
		// no-op
	}
	themePreference.subscribe((value) => {
		try {
			if (value === 'system') localStorage.removeItem(STORAGE_KEY);
			else localStorage.setItem(STORAGE_KEY, value);
		} catch {
			// no-op: localStorage unavailable (e.g. Safari private mode)
		}
	});
	theme.subscribe((value) => {
		const el = document.documentElement;
		el.classList.toggle('dark', value === 'dark');
		el.classList.toggle('light', value === 'light');
	});
}
