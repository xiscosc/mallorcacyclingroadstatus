// Run after the production build. Exercise the real routing hooks without contacting external APIs.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DOMParser } from '@xmldom/xmldom';
import { Server } from '../.svelte-kit/output/server/index.js';
import { manifest } from '../.svelte-kit/output/server/manifest-full.js';

const server = new Server(manifest);
await server.init({ env: {} });
globalThis.fetch = async () => Response.json({});

const xml = await readFile('.svelte-kit/cloudflare/sitemap.xml', 'utf8');
const sitemap = new DOMParser().parseFromString(xml, 'application/xml');
const entries = Array.from(sitemap.getElementsByTagName('url'));
const locationOf = (entry) => entry.getElementsByTagName('loc')[0].textContent;
const urls = new Set(entries.map(locationOf));
const { locales, baseLocale } = JSON.parse(await readFile('project.inlang/settings.json', 'utf8'));
const languageOf = (path) => locales.find((locale) => locale === path.split('/')[1]) ?? baseLocale;
assert.ok(urls.size > 0);
assert.equal(urls.size, entries.length);
assert.equal(sitemap.getElementsByTagName('lastmod').length, 0);

for (const entry of entries) {
	const url = locationOf(entry);
	const { origin, pathname } = new URL(url);
	const lang = languageOf(pathname);
	const alternates = Array.from(entry.getElementsByTagName('xhtml:link'));
	const byLanguage = new Map(
		alternates.map((link) => [link.getAttribute('hreflang'), link.getAttribute('href')])
	);
	assert.deepEqual([...byLanguage.keys()].sort(), [...locales, 'x-default'].sort(), url);
	assert.equal(byLanguage.get(lang), url);
	assert.equal(byLanguage.get('x-default'), byLanguage.get(baseLocale));
	const other = lang === 'es' ? 'de' : 'es';
	const request = new Request(url, {
		headers: {
			'sec-fetch-dest': 'document',
			'accept-language': other,
			cookie: `PARAGLIDE_LOCALE=${other}`
		}
	});
	const response = await server.respond(request, { getClientAddress: () => '127.0.0.1' });
	assert.equal(response.status, 200, `${url} returned ${response.status}`);
	const html = await response.text();
	assert.ok(html.includes(`<html lang="${lang}"`), url);
	assert.ok(html.includes(`rel="canonical" href="${url}"`), url);
	assert.ok(!html.includes('content="noindex'), url);
	for (const [locale, href] of byLanguage) {
		assert.ok(urls.has(href), href);
		assert.ok(html.includes(`hreflang="${locale}" href="${href}"`), `${url} → ${href}`);
	}
	for (const [, href] of html.matchAll(/<a\b[^>]*?\shref="([^"]+)"/g)) {
		const target = new URL(href, url);
		if (target.origin !== origin) continue;
		if (target.pathname.startsWith('/auth/') || target.pathname.endsWith('.gpx')) continue;
		assert.ok(urls.has(target.origin + target.pathname), `${url} → ${href}`);
		assert.equal(languageOf(target.pathname), lang, `${url} → ${href}`);
	}
}
console.log(`Verified ${urls.size} sitemap URLs and their localized links.`);
