import { error, json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { today } from '#lib/dates.ts';
import { pushConfig } from '#lib/server/push-config.ts';
import { remind } from '#lib/server/reminders.ts';
import type { RequestHandler } from './$types';

/** Compares secrets without leaking where they differ (or their length) through timing. */
async function safeEqual(a: string, b: string) {
	const enc = new TextEncoder();
	const [ha, hb] = await Promise.all([
		crypto.subtle.digest('SHA-256', enc.encode(a)),
		crypto.subtle.digest('SHA-256', enc.encode(b))
	]);
	const x = new Uint8Array(ha);
	const y = new Uint8Array(hb);
	let diff = 0;
	for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
	return diff === 0;
}

/** Called by the morning cron (worker/entry.js) with the cron secret. */
export const POST: RequestHandler = async ({ request, locals }) => {
	const secret = request.headers.get('x-cron-secret') ?? '';
	if (!env.CRON_SECRET || !(await safeEqual(secret, env.CRON_SECRET))) error(404);
	const cfg = pushConfig();
	if (!cfg) return json({ skipped: 'Notifications not set up' });
	return json(await remind(locals.db, cfg, today()));
};
