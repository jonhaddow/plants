import { error } from '@sveltejs/kit';
import { ALLOWED_PHOTO_TYPES, getPhoto } from '#lib/server/photos.ts';
import type { RequestHandler } from './$types';

/** A plant photo, for signed-in people only. Keys never change content, so it's cached for good. */
export const GET: RequestHandler = async ({ params, locals }) => {
	const photo = await getPhoto(locals.db, params.key);
	if (!photo) error(404);
	const allowed = ALLOWED_PHOTO_TYPES.has(photo.type);
	return new Response(photo.bytes, {
		headers: {
			'content-type': allowed ? photo.type : 'application/octet-stream',
			'cache-control': 'private, max-age=31536000, immutable',
			'content-security-policy': "sandbox; default-src 'none'",
			'x-content-type-options': 'nosniff',
			...(allowed ? {} : { 'content-disposition': 'attachment' })
		}
	});
};
