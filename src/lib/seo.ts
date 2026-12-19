import { baseLocale, getLocale, locales, localizeUrl, type Locale } from '$lib/paraglide/runtime';

export const SITE_NAME = 'Mallorca Cycling Road Status';
export const SITE_ORIGIN = 'https://mallorcacyclingroads.cc';

export const OG_IMAGE = {
	url: `${SITE_ORIGIN}/og-image.jpg`,
	width: '2848',
	height: '1504'
} as const;

/** SvelteKit removes trailing slashes, including the ones Paraglide adds to locale roots. */
export function localizedPath(path: string, locale: Locale = getLocale()): string {
	const { pathname } = localizeUrl(SITE_ORIGIN + path, { locale });
	return pathname === '/' ? pathname : pathname.replace(/\/$/, '');
}

export function pageUrl(path: string, locale: Locale = getLocale()): string {
	return SITE_ORIGIN + localizedPath(path, locale);
}

export function alternateLinks(path: string) {
	return [
		...locales.map((locale) => ({ locale, href: pageUrl(path, locale) })),
		{ locale: 'x-default', href: pageUrl(path, baseLocale) }
	];
}
