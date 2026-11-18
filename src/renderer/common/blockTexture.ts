import * as THREE from 'three';

/** Maps game UV units to an individual texture, extruding its edges beyond it. */
export const configureBlockTexture = (
	texture: THREE.Texture,
	width: number,
	height: number
) => {
	if (
		!Number.isFinite(width) ||
		!Number.isFinite(height) ||
		width <= 0 ||
		height <= 0
	)
		throw new Error('Block texture dimensions must be positive.');

	texture.wrapS = THREE.ClampToEdgeWrapping;
	texture.wrapT = THREE.ClampToEdgeWrapping;
	texture.repeat.set(16 / width, 16 / height);
	// Game cuboid UVs are measured up from the atlas row 16 pixels below
	// the texture's top, rather than from the bottom of the texture.
	texture.offset.set(0, 1 - 16 / height);
	texture.magFilter = THREE.NearestFilter;
	texture.minFilter = THREE.NearestFilter;
	texture.generateMipmaps = false;
	return texture;
};
