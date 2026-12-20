import { describe, expect, it } from 'vitest';
import { testDb } from './test-db.ts';
import { deletePhoto, getPhoto, photoFrom, savePhoto, sniffImageType } from './photos.ts';

const JPEG = Uint8Array.from({ length: 100_000 }, (_, i) =>
	i === 0 ? 0xff : i === 1 ? 0xd8 : i === 2 ? 0xff : (i * 7919) % 256
);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
const GIF = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);

describe('photos', () => {
	it('stores and returns the same bytes', async () => {
		const db = await testDb();
		const key = await savePhoto(db, { bytes: JPEG, type: 'image/jpeg' });
		expect(await getPhoto(db, key)).toEqual({ type: 'image/jpeg', bytes: JPEG });
		await deletePhoto(db, key);
		expect(await getPhoto(db, key)).toBeNull();
	});

	it('sniffs supported raster formats and rejects others', () => {
		expect(sniffImageType(JPEG)).toBe('image/jpeg');
		expect(sniffImageType(PNG)).toBe('image/png');
		expect(sniffImageType(WEBP)).toBe('image/webp');
		expect(sniffImageType(GIF)).toBe('image/gif');
		expect(sniffImageType(new TextEncoder().encode('<svg></svg>'))).toBeNull();
		expect(sniffImageType(new Uint8Array([1, 2, 3]))).toBeNull();
	});

	it('takes safe raster images matching magic bytes, and not huge ones', async () => {
		const form = new FormData();
		expect(await photoFrom(form)).toBeNull();

		form.set('photo', new File(['x'], 'notes.txt', { type: 'text/plain' }));
		expect(await photoFrom(form)).toBe('invalid');

		form.set('photo', new File(['<svg></svg>'], 'x.svg', { type: 'image/svg+xml' }));
		expect(await photoFrom(form)).toBe('invalid');

		form.set('photo', new File(['<svg></svg>'], 'spoof.jpg', { type: 'image/jpeg' }));
		expect(await photoFrom(form)).toBe('invalid');

		form.set('photo', new File([new Uint8Array(2_000_000)], 'big.jpg', { type: 'image/jpeg' }));
		expect(await photoFrom(form)).toBe('invalid');

		form.set('photo', new File([JPEG], 'p.jpg', { type: 'image/jpeg' }));
		expect(await photoFrom(form)).toEqual({ bytes: JPEG, type: 'image/jpeg' });

		// Stores the sniffed type rather than a mismatched declared image type.
		form.set('photo', new File([PNG], 'p.jpg', { type: 'image/jpeg' }));
		expect(await photoFrom(form)).toEqual({ bytes: PNG, type: 'image/png' });
	});
});
