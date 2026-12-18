import type { Ai, R2Bucket } from '@cloudflare/workers-types';
import { ConsellDeMallorcaArcGisProvider } from '$lib/server/incidents/consell-mallorca-arcgis';
import { IncidentsProvider } from '$lib/server/incidents/provider';
import { affectsRiders, type Incident } from '$lib/incidents';
import { CYCLING_ROADS } from '$lib/cycling-roads';
import { invalidateIncidentsCache } from '$lib/server/incidents-store';
import { groupIncidentNotes } from '$lib/server/incident-notes';
import { linkPartnerRaces } from '$lib/server/race-links';

export interface CronEnv {
	INCIDENTS: R2Bucket;
	/** Workers AI, used to condense incident notes. Optional: without it notes stay raw. */
	AI?: Ai;
	CONSELL_POINTS_URL: string;
	CONSELL_LINES_URL: string;
	/** PostHog project key: cron failures go to its error tracking. Optional. */
	POSTHOG_KEY?: string;
}

const R2_KEY = 'incidents.json';

type ProviderReport = {
	name: string;
	status: 'ok' | 'failed';
	count?: number;
	error?: string;
};

export type CronResult = {
	ok: boolean;
	count: number;
	providers: ProviderReport[];
	generatedAt: string | null;
};

function buildProviders(env: CronEnv): IncidentsProvider[] {
	return [new ConsellDeMallorcaArcGisProvider(env.CONSELL_POINTS_URL, env.CONSELL_LINES_URL)];
}

/** Told about a failure the cron recovers from, so it can be tracked. */
export type CronErrorReporter = (error: unknown, context: Record<string, string>) => void;

/** Pulls from every provider, merges, and writes the result to R2. Partial-failure tolerant. */
export async function runCron(
	env: CronEnv,
	reportError: CronErrorReporter = () => {}
): Promise<CronResult> {
	const all: Incident[] = [];
	const report: ProviderReport[] = [];
	let anySucceeded = false;

	for (const provider of buildProviders(env)) {
		try {
			const loaded = await provider.load({ fetch: globalThis.fetch }, { roads: CYCLING_ROADS });
			const incidents = loaded.filter(affectsRiders);
			all.push(...incidents);
			report.push({ name: provider.name, status: 'ok', count: incidents.length });
			anySucceeded = true;
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			console.error(`provider ${provider.name} failed:`, message);
			reportError(err, { where: 'cron', provider: provider.name });
			report.push({ name: provider.name, status: 'failed', error: message });
		}
	}

	// Keep last-known-good data if every provider failed.
	if (!anySucceeded) {
		return { ok: false, count: 0, providers: report, generatedAt: null };
	}

	const linked = await linkPartnerRaces(all, globalThis.fetch);
	const { incidents, notes } = await groupIncidentNotes(linked, env.INCIDENTS, env.AI);
	const generatedAt = new Date().toISOString();
	await env.INCIDENTS.put(R2_KEY, JSON.stringify({ generatedAt, incidents, notes }), {
		httpMetadata: { contentType: 'application/json; charset=utf-8' }
	});
	await invalidateIncidentsCache((caches as CacheStorage & { default: Cache }).default);
	return { ok: true, count: incidents.length, providers: report, generatedAt };
}
