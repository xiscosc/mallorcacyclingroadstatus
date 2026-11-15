import type { KVNamespace } from '@cloudflare/workers-types';
import type { StoredShare } from '$lib/share';

/** KV deletes a share this long after it's saved. */
const TTL_S = 3 * 24 * 60 * 60;
const ID_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const ID_LENGTH = 10;

/** Saves a share (already checked by `parseStoredShare`) and returns its id. */
export async function saveShare(kv: KVNamespace, share: StoredShare): Promise<string> {
	const bytes = crypto.getRandomValues(new Uint8Array(ID_LENGTH));
	const id = Array.from(bytes, (b) => ID_ALPHABET[b % ID_ALPHABET.length]).join('');
	await kv.put(id, JSON.stringify(share), { expirationTtl: TTL_S });
	return id;
}

/** The share saved under `id`; null once it has expired or if it never existed. */
export function getShare(kv: KVNamespace, id: string): Promise<StoredShare | null> {
	return kv.get<StoredShare>(id, 'json');
}
