import { DateTime } from 'luxon';
import { IncidentType, type Incident } from '$lib/incidents';

/**
 * Public iCalendar feed of every running race on Mallorca, from our partner Mallorca Runs.
 * Most of its races are imported from Elitechip, so a race's name slugifies to the same
 * slug Elitechip uses in its competition URLs (e.g. "XXXVII Cursa de s'È 2026" ↔
 * `elitechip.net/ca/competicions/xxxvii-cursa-de-s-e-2026`).
 */
const FEED_URL = 'https://www.mallorcaruns.com/feeds/races.ics';
const ZONE = 'Europe/Madrid';

type Race = {
	name: string;
	url: string;
	/** Race day in Europe/Madrid, `yyyyMMdd`. */
	day: string;
};

/**
 * Points race closures at the race's Mallorca Runs page instead of the link the road
 * authority gives (usually the Elitechip sign-up page). A race is matched by Elitechip
 * slug when the source links there, otherwise by its name appearing in the source's
 * remark on a day the incident covers. Never throws: if the feed is down the source's
 * own links stay.
 */
export async function linkPartnerRaces(
	incidents: Incident[],
	fetch: typeof globalThis.fetch
): Promise<Incident[]> {
	if (!incidents.some((i) => i.type === IncidentType.Sports)) return incidents;
	let races: Race[];
	try {
		const res = await fetch(FEED_URL);
		if (!res.ok) throw new Error(`responded ${res.status}`);
		races = parseRaces(await res.text());
	} catch (err) {
		console.error('mallorca runs feed failed:', err instanceof Error ? err.message : err);
		return incidents;
	}

	const bySlug = new Map(races.map((r) => [slugify(r.name), r]));
	return incidents.map((incident) => {
		if (incident.type !== IncidentType.Sports) return incident;
		const race = matchBySlug(incident, bySlug) ?? matchByName(incident, races);
		return race ? { ...incident, moreInfoUrl: race.url } : incident;
	});
}

function matchBySlug(incident: Incident, bySlug: Map<string, Race>): Race | undefined {
	if (!incident.moreInfoUrl) return undefined;
	const url = new URL(incident.moreInfoUrl);
	if (!/(^|\.)elitechip\.net$/.test(url.hostname)) return undefined;
	const slug = url.pathname.match(/\/(?:competicions|competitions|competiciones)\/([^/]+)/)?.[1];
	return slug ? bySlug.get(slug) : undefined;
}

/** "XXXVII Cursa de s'È 2026" is quoted as "Cursa de s'È 2026" in the remark, so the edition numeral and year are dropped. */
function matchByName(incident: Incident, races: Race[]): Race | undefined {
	if (!incident.notes || !incident.startDate) return undefined;
	const notes = `-${slugify(incident.notes)}-`;
	const from = DateTime.fromJSDate(incident.startDate).setZone(ZONE).toFormat('yyyyMMdd');
	const to = DateTime.fromJSDate(incident.endDate ?? incident.startDate)
		.setZone(ZONE)
		.toFormat('yyyyMMdd');
	return races.find((race) => {
		if (race.day < from || race.day > to) return false;
		const core = slugify(race.name)
			.replace(/^[ivxlcdm]+-/, '')
			.replace(/-\d{4}$/, '');
		return core.length >= 6 && notes.includes(`-${core}-`);
	});
}

/** Elitechip-style slug: accents dropped, every run of non-alphanumerics a single dash. */
function slugify(text: string): string {
	return text
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
}

/** Just enough RFC 5545 for this feed: unfolded lines, one race per VEVENT. */
function parseRaces(ics: string): Race[] {
	const lines = ics.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
	const races: Race[] = [];
	let event: Record<string, string> | null = null;
	for (const line of lines) {
		if (line === 'BEGIN:VEVENT') event = {};
		else if (line === 'END:VEVENT') {
			const race = event && toRace(event);
			if (race) races.push(race);
			event = null;
		} else if (event) {
			const colon = line.indexOf(':');
			if (colon < 0) continue;
			const name = line.slice(0, colon).split(';')[0];
			event[name] = line.slice(colon + 1);
		}
	}
	return races;
}

function toRace(event: Record<string, string>): Race | undefined {
	const name = event.SUMMARY?.replace(/\\([\\;,])/g, '$1').replace(/\\n/gi, ' ');
	const day = event.DTSTART?.match(/^\d{8}/)?.[0];
	if (!name || !day || !event.URL) return undefined;
	try {
		const url = new URL(event.URL);
		if (url.protocol !== 'https:') return undefined;
		// The feed tags its links for its own stats; tag ours as a referral instead.
		url.searchParams.delete('ref');
		url.searchParams.set('utm_source', 'mallorcacyclingroads.cc');
		url.searchParams.set('utm_medium', 'referral');
		return { name, url: url.href, day };
	} catch {
		return undefined;
	}
}
