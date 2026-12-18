import { createRemoteJWKSet, jwtVerify } from 'jose';
import { runCron, type CronEnv, type CronErrorReporter } from '$lib/server/cron';

export const ADMIN_CRON_PATH = '/admin/cron';

export interface AdminCronEnv extends CronEnv {
	/** Zero Trust team domain, e.g. `https://<team>.cloudflareaccess.com`. */
	ACCESS_TEAM_DOMAIN?: string;
	/** Audience (AUD) tag of the Access application that guards {@link ADMIN_CRON_PATH}. */
	ACCESS_CRON_AUD?: string;
}

/** Cached per isolate; jose refetches the keys when Access rotates them. */
let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;

/**
 * Runs the incidents cron on demand. A Cloudflare Access application on this path makes
 * the visitor sign in first; the worker then checks the token Access signed, so the path
 * stays closed even if the Access application is removed. `ctx.access` can't be used:
 * Workers with static assets run behind a router that doesn't pass it on.
 */
export async function handleAdminCron(
	request: Request,
	env: AdminCronEnv,
	reportError: CronErrorReporter
): Promise<Response> {
	if (request.method !== 'GET' && request.method !== 'POST') {
		return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, POST' } });
	}
	const { ACCESS_TEAM_DOMAIN: issuer, ACCESS_CRON_AUD: audience } = env;
	if (!issuer || !audience) return new Response('Not configured', { status: 503 });

	const token = request.headers.get('cf-access-jwt-assertion');
	if (!token) return new Response('Forbidden', { status: 403 });
	try {
		jwks ??= createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer));
		await jwtVerify(token, jwks, { issuer, audience });
	} catch {
		return new Response('Forbidden', { status: 403 });
	}

	const result = await runCron(env, reportError).catch((err) => {
		reportError(err, { where: 'cron', trigger: 'manual' });
		throw err;
	});
	console.log('cron run (manual):', JSON.stringify(result));
	return Response.json(result, {
		status: result.ok ? 200 : 502,
		headers: { 'cache-control': 'no-store' }
	});
}
