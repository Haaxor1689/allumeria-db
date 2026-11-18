import * as THREE from 'three';

import { configureBlockTexture } from '#renderer/common/blockTexture.ts';
import { getDefaultTexture } from '#renderer/common/defaultTexture.ts';

export const createBrowserTextureLoader = () => {
	const loader = new THREE.TextureLoader();
	const cache = new Map<string, Promise<THREE.Texture>>();

	const loadTexture = async (
		textureName: string | number
	): Promise<THREE.Texture> => {
		if (typeof textureName === 'number') return getDefaultTexture(textureName);

		const cached = cache.get(textureName);
		if (cached) return await cached;

		const pending = (async () => {
			let texture: THREE.Texture;
			try {
				texture = await loader.loadAsync(
					/^(https?:|data:|blob:|\/)/.test(textureName)
						? textureName
						: `/assets/blocks/${textureName}.webp`
				);
			} catch (err) {
				console.warn(
					`Failed to load texture ${textureName}; using slot 0.`,
					err
				);
				return await loadTexture(0);
			}
			const image = texture.image as
				| { width?: number; height?: number }
				| undefined;
			if (!image?.width || !image.height)
				throw new Error(`Texture ${textureName} has no dimensions.`);
			return configureBlockTexture(texture, image.width, image.height);
		})();

		cache.set(textureName, pending);
		return await pending;
	};

	return loadTexture;
};
