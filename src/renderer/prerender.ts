import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import sharp from 'sharp';
import * as THREE from 'three';

import blocks from '#data/blocks.json';
import entities from '#data/entities.json';
import { getDefaultTexture } from '#renderer/common/defaultTexture.ts';
import { blockModelsExt, getModelVariants } from '#utils/blockModel.ts';

import { buildBlockGroup, buildQuadGroups } from './blockRenderer.ts';
import { buildEntityGroup } from './entityRenderer.ts';
import {
	createNodeThreeRenderer,
	type HeadlessGLContext
} from './node/renderer.ts';
import { createNodeTextureLoader } from './node/textureLoader.ts';

const createNodeAssetTextureLoader = (textureRootDir: string) => {
	const cache = new Map<string, Promise<THREE.Texture>>();

	return async (textureRef: string | number) => {
		if (typeof textureRef === 'number') return getDefaultTexture(textureRef);

		const cached = cache.get(textureRef);
		if (cached) return await cached;

		const pending = (async () => {
			const raw = await readFile(
				resolve(textureRootDir, `${textureRef.replace('.', '/')}.webp`)
			);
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

			texture.flipY = true;
			texture.needsUpdate = true;
			texture.wrapS = THREE.ClampToEdgeWrapping;
			texture.wrapT = THREE.ClampToEdgeWrapping;
			texture.magFilter = THREE.NearestFilter;
			texture.minFilter = THREE.NearestFilter;
			texture.generateMipmaps = false;
			return texture;
		})();

		cache.set(textureRef, pending);
		return await pending;
	};
};

const createNodeModelLoader = (modelRootDir: string) => {
	const cache = new Map<string, Promise<any>>();

	return async (modelRef: string) => {
		const cached = cache.get(modelRef);
		if (cached) return await cached;

		const pending = (async () => {
			const raw = await readFile(
				resolve(modelRootDir, `${modelRef.replace('.', '/')}.json`)
			);
			return JSON.parse(raw.toString('utf8'));
		})();

		cache.set(modelRef, pending);
		return await pending;
	};
};
type FitCameraOptions = {
	camera: THREE.OrthographicCamera;
	object: THREE.Object3D;
	aspect: number;
	padding?: number;
	pitch?: number;
	yaw?: number;
};

const fitCameraToObject = ({
	camera,
	object,
	aspect,
	padding = 0.6,
	pitch = 25,
	yaw = 30
}: FitCameraOptions) => {
	const bounds = new THREE.Box3().setFromObject(object);
	const size = bounds.getSize(new THREE.Vector3());
	const center = bounds.getCenter(new THREE.Vector3());

	object.position.sub(center);

	const maxDim = Math.max(size.x, size.y, size.z, 1);
	const paddedDim = maxDim * (1 + Math.max(-0.95, padding));
	const halfFrustumHeight = Math.max(0.01, paddedDim / 2);
	const halfFrustumWidth = Math.max(0.01, halfFrustumHeight * aspect);
	const distance = Math.max(paddedDim * 2, 5);
	const pitchRadians = THREE.MathUtils.degToRad(pitch);
	const yawRadians = THREE.MathUtils.degToRad(yaw);
	camera.left = -halfFrustumWidth;
	camera.right = halfFrustumWidth;
	camera.top = halfFrustumHeight;
	camera.bottom = -halfFrustumHeight;
	camera.near = 0.01;
	camera.far = Math.max(100, distance * 10);
	camera.position.set(
		Math.sin(yawRadians) * Math.cos(pitchRadians) * distance,
		Math.sin(pitchRadians) * distance,
		-Math.cos(yawRadians) * Math.cos(pitchRadians) * distance
	);
	camera.lookAt(0, 0, 0);
	camera.updateProjectionMatrix();
};

const renderToFile = async (
	gl: HeadlessGLContext,
	width: number,
	height: number,
	outputPath: string
) => {
	const pixels = new Uint8Array(width * height * 4);
	gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);

	const imageBuffer = await sharp(pixels, {
		raw: { width, height, channels: 4 }
	})
		.flip()
		.webp({ quality: 90, effort: 5 })
		.toBuffer();

	await writeFile(outputPath, imageBuffer);
};

const disposeGroup = (group: THREE.Object3D) =>
	group.traverse(object => {
		if (object instanceof THREE.Mesh) {
			object.geometry.dispose();
			if (Array.isArray(object.material)) {
				for (const material of object.material) material.dispose();
			} else {
				object.material.dispose();
			}
		}
	});

type PreviewRendererOptions = {
	outputDir: string;
	width: number;
	height: number;
};

const createPreviewRenderer = async ({
	outputDir,
	width,
	height
}: PreviewRendererOptions) => {
	const halfHeight = 1;
	const halfWidth = halfHeight * (width / height);
	const camera = new THREE.OrthographicCamera(
		-halfWidth,
		halfWidth,
		halfHeight,
		-halfHeight,
		0.1,
		100
	);
	const aspect = width / height;
	const { renderer, glContext } = createNodeThreeRenderer({ width, height });
	const scene = new THREE.Scene();

	await unlink(outputDir).catch(() => {
		// ignore if directory does not exist
	});
	await mkdir(outputDir, { recursive: true });

	return {
		render: async (group: THREE.Object3D, name: string) => {
			scene.add(group);
			fitCameraToObject({ camera, object: group, aspect });
			renderer.render(scene, camera);
			await renderToFile(
				glContext,
				width,
				height,
				resolve(outputDir, `${name}.webp`)
			);
			scene.remove(group);
			disposeGroup(group);
		},
		dispose: () => {
			try {
				renderer.dispose();
			} catch {
				// headless-gl under Node does not expose browser animation APIs used by dispose
			}
		}
	};
};

type PrerenderBlocksOptions = {
	textureDir?: string;
	outputDir?: string;
	onlyBlockId?: string;
	width?: number;
	height?: number;
};

export const prerenderBlockPreviews = async ({
	textureDir = resolve(process.cwd(), 'public/assets/blocks'),
	outputDir = resolve(process.cwd(), 'public/previews/blocks'),
	onlyBlockId,
	width = 96,
	height = 96
}: PrerenderBlocksOptions = {}) => {
	const loadTexture = createNodeTextureLoader(textureDir);
	const preview = await createPreviewRenderer({ outputDir, width, height });

	for (const block of [{ id: 'missing', textures: [0] }, ...blocks].filter(
		b => !!b.textures?.length && (!onlyBlockId || b.id === onlyBlockId)
	)) {
		const groups = await buildBlockGroup(block, loadTexture);
		for (const [idx, group] of groups.entries()) {
			const name = `${block.id}${idx ? `_${idx}` : ''}`;
			await preview.render(group, name);
			console.log(`Rendered block ${name}`);
		}
	}

	preview.dispose();
};

type PrerenderBlockModelsOptions = {
	textureDir?: string;
	outputDir?: string;
	width?: number;
	height?: number;
};

export const prerenderBlockModelPreviews = async ({
	textureDir = resolve(process.cwd(), 'public/assets/blocks'),
	outputDir = resolve(process.cwd(), 'public/previews/models'),
	width = 96,
	height = 96
}: PrerenderBlockModelsOptions = {}) => {
	const loadTexture = createNodeTextureLoader(textureDir);
	const preview = await createPreviewRenderer({ outputDir, width, height });

	for (const data of blockModelsExt) {
		const [variant] = getModelVariants(data);
		if (!variant?.length) {
			console.warn(`Skipping model ${data.id}: no quads`);
			continue;
		}

		const [group] = await buildQuadGroups([variant], loadTexture);
		if (!group) continue;
		await preview.render(group, data.id);
		console.log(`Rendered model ${data.id}`);
	}

	preview.dispose();
};

type PrerenderEntityLikeOptions = {
	outputDir?: string;
	modelDir?: string;
	textureDir?: string;
	width?: number;
	height?: number;
};

export const prerenderModelPreviews = async ({
	outputDir = resolve(process.cwd(), 'public/previews/entities'),
	modelDir = resolve(process.cwd(), 'public/assets/models'),
	textureDir = resolve(process.cwd(), 'public/assets/textures'),
	width = 208,
	height = 312
}: PrerenderEntityLikeOptions) => {
	const loadTexture = createNodeAssetTextureLoader(textureDir);
	const loadModel = createNodeModelLoader(modelDir);
	const preview = await createPreviewRenderer({ outputDir, width, height });

	for (const entry of entities.filter(e => e.category === 'creature')) {
		if (!entry.model || !entry.texture) {
			console.warn(`Skipping entity ${entry.id}: missing model or texture`);
			continue;
		}

		try {
			const groups = await buildEntityGroup({
				model: entry.model,
				texture: entry.texture,
				loadTexture,
				loadModel
			});

			for (const [idx, group] of groups.entries()) {
				const name = `${entry.id}${idx ? `_${idx}` : ''}`;
				await preview.render(group, name);
				console.log(`Rendered entity ${name}`);
			}
		} catch (err) {
			console.warn(
				`Skipping entity ${entry.id}: ${err instanceof Error ? err.message : String(err)}`
			);
		}
	}

	preview.dispose();
};
