import * as THREE from 'three';

import { configureBlockTexture } from '#renderer/common/blockTexture.ts';
import { type BlockModelTexture } from '#utils/blockModel.ts';

const DEFAULT_TEXTURE_SIZE = 16;
const GRID_CELL_SIZE = 2;
const HUE_STEP = 137.508;
const GRID_SATURATION = 0.5;

const hslToRgb = (hue: number, saturation: number, lightness: number) => {
	const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
	const h = (hue / 60) % 6;
	const x = chroma * (1 - Math.abs((h % 2) - 1));
	const [r, g, b] =
		h < 1
			? [chroma, x, 0]
			: h < 2
				? [x, chroma, 0]
				: h < 3
					? [0, chroma, x]
					: h < 4
						? [0, x, chroma]
						: h < 5
							? [x, 0, chroma]
							: [chroma, 0, x];
	const m = lightness - chroma / 2;
	return [r + m, g + m, b + m].map(v => Math.round(v * 255)) as [
		number,
		number,
		number
	];
};

// RGBA pixels, rows top-to-bottom, of a checker grid tinted by slot index.
const createDefaultTexturePixels = (index: number) => {
	const size = DEFAULT_TEXTURE_SIZE;
	const hue = (index * HUE_STEP) % 360;
	const pixels = new Uint8ClampedArray(size * size * 4);
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			const cellX = Math.floor(x / GRID_CELL_SIZE);
			const cellY = Math.floor(y / GRID_CELL_SIZE);
			const diagonal = (cellX + cellY) / ((size / GRID_CELL_SIZE) * 2 - 2);
			const checker = (cellX + cellY) % 2 === 0 ? -0.07 : 0.07;
			const lightness = 0.3 + diagonal * 0.58 + checker;
			const [r, g, b] = hslToRgb(hue, GRID_SATURATION, lightness);
			const offset = (y * size + x) * 4;
			pixels[offset] = r;
			pixels[offset + 1] = g;
			pixels[offset + 2] = b;
			pixels[offset + 3] = 255;
		}
	}
	return pixels;
};

const textureCache = new Map<number, THREE.DataTexture>();

// Shared across renders; callers must not dispose textures flagged persistent.
export const getDefaultTexture = (index: number) => {
	const cached = textureCache.get(index);
	if (cached) return cached;

	const texture = new THREE.DataTexture(
		new Uint8Array(createDefaultTexturePixels(index).buffer),
		DEFAULT_TEXTURE_SIZE,
		DEFAULT_TEXTURE_SIZE,
		THREE.RGBAFormat,
		THREE.UnsignedByteType
	);
	// Pixels are generated top-to-bottom; flip on upload to match GL UV convention.
	texture.flipY = true;
	configureBlockTexture(texture, DEFAULT_TEXTURE_SIZE, DEFAULT_TEXTURE_SIZE);
	texture.userData.persistent = true;
	texture.needsUpdate = true;
	textureCache.set(index, texture);
	return texture;
};

export const isPersistentTexture = (texture: THREE.Texture) =>
	texture.userData.persistent === true;

const cache = new Map<number, BlockModelTexture>();

export const getDefaultBlockModelTexture = (index: number) => {
	const cached = cache.get(index);
	if (cached) return cached;

	const canvas = document.createElement('canvas');
	canvas.width = DEFAULT_TEXTURE_SIZE;
	canvas.height = DEFAULT_TEXTURE_SIZE;
	const context = canvas.getContext('2d');
	if (!context)
		throw new Error('Failed to create default texture canvas context.');

	context.putImageData(
		new ImageData(
			createDefaultTexturePixels(index),
			DEFAULT_TEXTURE_SIZE,
			DEFAULT_TEXTURE_SIZE
		),
		0,
		0
	);

	const texture = { name: 'Default', url: canvas.toDataURL() };
	cache.set(index, texture);
	return texture;
};
