import { eq } from 'drizzle-orm';
import { photo } from './db/schema.ts';
import type { DB } from './db/index.ts';

/**
 * Phones shrink photos to about 200 KB before sending (src/lib/photo.ts).
 * This is the backstop: as base64 it must fit D1's 2 MB a value.
 */
const MAX_BYTES = 1_400_000;

/** Safe raster image formats only (blocks SVG and other active content). */
export const ALLOWED_PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export type PhotoUpload = { bytes: Uint8Array; type: string };

/** Detects a safe raster image type from its magic bytes, or null if unrecognised. */
export function sniffImageType(bytes: Uint8Array): string | null {
	if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
		return 'image/jpeg';
	}
	if (
		bytes.length >= 8 &&
		bytes[0] === 0x89 &&
		bytes[1] === 0x50 &&
		bytes[2] === 0x4e &&
		bytes[3] === 0x47 &&
		bytes[4] === 0x0d &&
		bytes[5] === 0x0a &&
		bytes[6] === 0x1a &&
		bytes[7] === 0x0a
	) {
		return 'image/png';
	}
	if (
		bytes.length >= 12 &&
		bytes[0] === 0x52 &&
		bytes[1] === 0x49 &&
		bytes[2] === 0x46 &&
		bytes[3] === 0x46 &&
		bytes[8] === 0x57 &&
		bytes[9] === 0x45 &&
		bytes[10] === 0x42 &&
		bytes[11] === 0x50
	) {
		return 'image/webp';
	}
	if (
		bytes.length >= 6 &&
		bytes[0] === 0x47 &&
		bytes[1] === 0x49 &&
		bytes[2] === 0x46 &&
		bytes[3] === 0x38 &&
		(bytes[4] === 0x37 || bytes[4] === 0x39) &&
		bytes[5] === 0x61
	) {
		return 'image/gif';
	}
	return null;
}

/** The photo from a form, if one was picked and matches an allowed raster image format. */
export async function photoFrom(form: FormData): Promise<PhotoUpload | 'invalid' | null> {
	const file = form.get('photo');
	if (!(file instanceof File) || file.size === 0) return null;
	if (!ALLOWED_PHOTO_TYPES.has(file.type) || file.size > MAX_BYTES) return 'invalid';
	const bytes = new Uint8Array(await file.arrayBuffer());
	const type = sniffImageType(bytes);
	if (!type) return 'invalid';
	return { bytes, type };
}

// Native base64 on Uint8Array takes microseconds. Decoding a photo by hand took
// ~50 ms of CPU, past the Workers free plan's ~10 ms, so photos failed to load.
// (Node 24 lacks these; tests and the dev server get them from src/node-shims.ts.)

/** Stores a photo; each gets a new key, so it can be cached for good. */
export async function savePhoto(db: DB, upload: PhotoUpload) {
	const key = crypto.randomUUID();
	const data = upload.bytes.toBase64();
	await db.insert(photo).values({ key, type: upload.type, data });
	return key;
}

export async function getPhoto(db: DB, key: string) {
	const [row] = await db.select().from(photo).where(eq(photo.key, key));
	if (!row) return null;
	return { type: row.type, bytes: Uint8Array.fromBase64(row.data) };
}

export async function deletePhoto(db: DB, key: string | null) {
	if (key) await db.delete(photo).where(eq(photo.key, key));
}
