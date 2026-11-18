import { readFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';

import sharp from 'sharp';
import * as THREE from 'three';

import { configureBlockTexture } from '../common/blockTexture.ts';
import { getDefaultTexture } from '../common/defaultTexture.ts';

export const createNodeTextureLoader = (textureDir: string) => {
	const cache = new Map<string, Promise<THREE.Texture>>();

	const loadTexture = async (
		textureRef: string | number
	): Promise<THREE.Texture> => {
		if (typeof textureRef === 'number') return getDefaultTexture(textureRef);

		const cached = cache.get(textureRef);
		if (cached) return await cached;

		const pending = (async () => {
			let raw: Buffer;
			try {
				raw = await readFile(
					isAbsolute(textureRef)
						? textureRef
						: join(textureDir, `${textureRef}.webp`)
				);
			} catch (err) {
				console.warn(
					`Failed to load texture ${textureRef}; using slot 0.`,
					err
				);
				return await loadTexture(0);
			}

			const image = sharp(raw);
			const metadata = await image.metadata();

			if (!metadata.width || !metadata.height) {
				throw new Error(
					`Texture ${textureRef} is missing width or height metadata`
				);
			}

			const rgba = await image.ensureAlpha().raw().toBuffer();
			const texture = new THREE.DataTexture(
				rgba,
				metadata.width,
				metadata.height,
				THREE.RGBAFormat,
				THREE.UnsignedByteType
			);

			// Sharp outputs rows from top-to-bottom; flip on upload to match GL UV convention.
			texture.flipY = true;
			texture.needsUpdate = true;
			return configureBlockTexture(texture, metadata.width, metadata.height);
		})();

		cache.set(textureRef, pending);
		return await pending;
	};

	return loadTexture;
};
