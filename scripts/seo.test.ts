import { expect, spyOn, test } from 'bun:test';
import { DOMParser } from '@xmldom/xmldom';
import { baseLocale, locales } from '../project.inlang/settings.json';

const sitemap = Bun.file(`${import.meta.dir}/../.svelte-kit/cloudflare/sitemap.xml`);
const languageOf = (path: string) =>
	locales.find((locale) => locale === path.split('/')[1]) ?? baseLocale;

test.skipIf(!(await sitemap.exists()))('built sitemap matches the localized pages', async () => {
	const { Server } = await import('../.svelte-kit/output/server/index.js');
	const { manifest } = await import('../.svelte-kit/output/server/manifest-full.js');
	const server = new Server(manifest);
	await server.init({ env: {} });
	// Keep weather requests offline while rendering the pages.
	using _fetch = spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({}));

	const xml = new DOMParser().parseFromString(await sitemap.text(), 'application/xml');
	const entries = Array.from(xml.getElementsByTagName('url'), (entry) => ({
		url: new URL(entry.getElementsByTagName('loc')[0].textContent!),
		alternates: new Map(
			Array.from(
				entry.getElementsByTagName('xhtml:link'),
				(link) => [link.getAttribute('hreflang')!, link.getAttribute('href')!] as const
			)
		)
	}));
	const urls = new Set(entries.map(({ url }) => url.href));
	expect(urls.size).toBeGreaterThan(0);
	expect(urls.size).toBe(entries.length);
	expect(xml.getElementsByTagName('lastmod')).toHaveLength(0);

	for (const { url, alternates } of entries) {
		const lang = languageOf(url.pathname);
		expect([...alternates.keys()].sort()).toEqual([...locales, 'x-default'].sort());
		expect(alternates.get(lang)).toBe(url.href);
		expect(alternates.get('x-default')).toBe(alternates.get(baseLocale));

		const other = lang === 'es' ? 'de' : 'es';
		const request = new Request(url, {
			headers: {
				'sec-fetch-dest': 'document',
				'accept-language': other,
				cookie: `PARAGLIDE_LOCALE=${other}`
			}
		});
		const response = await server.respond(request, { getClientAddress: () => '127.0.0.1' });
		expect(response.status, url.href).toBe(200);
		const html = await response.text();
		expect(html).toContain(`<html lang="${lang}"`);
		expect(html).toContain(`rel="canonical" href="${url.href}"`);
		expect(html).not.toContain('content="noindex');
		for (const [locale, href] of alternates) {
			expect(urls.has(href), href).toBe(true);
			expect(html).toContain(`hreflang="${locale}" href="${href}"`);
		}
		for (const [, href] of html.matchAll(/<a\b[^>]*?\shref="([^"]+)"/g)) {
			const target = new URL(href, url);
			if (target.origin !== url.origin) continue;
			if (target.pathname.startsWith('/auth/') || target.pathname.endsWith('.gpx')) continue;
			expect(urls.has(target.origin + target.pathname), href).toBe(true);
			expect(languageOf(target.pathname), href).toBe(lang);
		}
	}
});
