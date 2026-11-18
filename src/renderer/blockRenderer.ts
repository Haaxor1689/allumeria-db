import * as THREE from 'three';

import { type Block } from '#server/types.ts';
import {
	blockModelsExt,
	getModelQuads,
	type QuadMesh,
	type Vec3
} from '#utils/blockModel.ts';

const modelQuads = new Map(
	blockModelsExt.map(model => [model.id, getModelQuads(model)])
);

const createTextureMaterial = (texture: THREE.Texture, doubleSided = false) =>
	new THREE.MeshBasicMaterial({
		map: texture,
		transparent: true,
		alphaTest: 0.01,
		side: doubleSided ? THREE.DoubleSide : THREE.FrontSide
	});

const createQuadGeometry = (quad: QuadMesh): THREE.BufferGeometry => {
	const geometry = new THREE.BufferGeometry();
	const positions = new Float32Array([
		...quad.vertices[0],
		...quad.vertices[1],
		...quad.vertices[2],
		...quad.vertices[3]
	]);

	const [rawU0, rawV0, rawU1, rawV1] = quad.uvs ?? [0, 0, 16, 16];
	// Authored quads measure V down from the texture top, unlike cuboid UVs.
	const u0 = rawU0 / 16;
	const v0 = quad.uvOrigin === 'texture' ? 1 - rawV1 / 16 : rawV0 / 16;
	const u1 = rawU1 / 16;
	const v1 = quad.uvOrigin === 'texture' ? 1 - rawV0 / 16 : rawV1 / 16;

	// Inset the UVs slightly to avoid texture bleeding
	const uvInset = 0.005;
	const uvs = new Float32Array([
		u0 + uvInset,
		v0 + uvInset,
		u0 + uvInset,
		v1 - uvInset,
		u1 - uvInset,
		v1 - uvInset,
		u1 - uvInset,
		v0 + uvInset
	]);

	geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
	geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
	geometry.setIndex([0, 2, 1, 0, 3, 2]);
	geometry.computeVertexNormals();
	return geometry;
};

type BlockRenderData = Pick<Block, 'id' | 'class' | 'blockModel'> & {
	textures: (string | number)[];
};

export const getBlockVariants = ({
	class: className,
	blockModel = 'cube',
	textures
}: BlockRenderData): QuadMesh[][] => {
	const meshes = modelQuads.get(blockModel) ?? [];

	const cast = (
		mesh: (typeof meshes)[number],
		texture: string | number
	): QuadMesh => ({
		vertices: mesh.vertices,
		uvs: mesh.uvs,
		texture,
		flag: mesh.flag ?? 0,
		doubleSided: mesh.doubleSided,
		uvOrigin: mesh.uvOrigin
	});

	if (className === 'ToggleLamp' && blockModel === 'cube')
		return textures.map(texture => meshes.map(mesh => cast(mesh, texture)));

	if (className === 'Plant')
		return textures.map(texture => meshes.map(mesh => cast(mesh, texture)));

	if (blockModel === 'small_plant')
		return textures
			.toReversed()
			.map(texture => meshes.map(mesh => cast(mesh, texture)));

	if (blockModel === 'sign')
		return meshes.reduce((acc, mesh) => {
			const idx = mesh.flag ?? 0;
			acc[idx] ??= [];
			acc[idx].push(cast(mesh, textures[idx] ?? idx));
			return acc;
		}, [] as QuadMesh[][]);

	if (blockModel === 'door')
		return [
			[
				...meshes
					.filter(m => !m.flag)
					.map(mesh =>
						cast(
							mesh,
							textures[(mesh.textureIndex ?? 0) * 2 + 1] ??
								(mesh.textureIndex ?? 0) * 2 + 1
						)
					),
				...meshes
					.filter(m => !m.flag)
					.map(({ vertices, ...mesh }) =>
						cast(
							{
								...mesh,
								vertices: (vertices as [Vec3, Vec3, Vec3, Vec3]).map(
									([x, y, z]) => [x, y + 1, z] as Vec3
								) as [Vec3, Vec3, Vec3, Vec3]
							},
							textures[(mesh.textureIndex ?? 0) * 2] ??
								(mesh.textureIndex ?? 0) * 2
						)
					)
			]
		];

	if (blockModel === 'bed')
		return [
			meshes.map(mesh => {
				const idx = mesh.flag ?? 0;
				const meshData =
					idx === 1
						? {
								...mesh,
								vertices: (mesh.vertices as [Vec3, Vec3, Vec3, Vec3]).map(
									([x, y, z]) => [x + 1, y, z] as Vec3
								) as [Vec3, Vec3, Vec3, Vec3]
							}
						: mesh;
				return cast(
					meshData,
					textures[mesh.textureIndex ?? 0] ??
						textures[0] ??
						mesh.textureIndex ??
						0
				);
			})
		];

	if (blockModel === 'spike_trap') {
		const variants = meshes.map(mesh =>
			cast(
				mesh,
				textures[mesh.textureIndex ?? 0] ??
					textures[0] ??
					mesh.textureIndex ??
					0
			)
		);
		return [variants, variants.filter(v => v.flag === 0)];
	}

	return meshes.reduce((acc, mesh) => {
		const idx = mesh.flag ?? 0;
		acc[idx] ??= [];
		acc[idx].push(
			cast(
				mesh,
				textures[mesh.textureIndex ?? 0] ??
					textures[0] ??
					mesh.textureIndex ??
					0
			)
		);
		return acc;
	}, [] as QuadMesh[][]);
};

export const buildBlockGroup = async (
	block: BlockRenderData,
	loadTexture: (name: string | number) => Promise<THREE.Texture>
) => await buildQuadGroups(getBlockVariants(block), loadTexture);

export const buildQuadGroups = async (
	variants: QuadMesh[][],
	loadTexture: (name: string | number) => Promise<THREE.Texture>
) => {
	const textureCache = new Map<string | number, THREE.Texture>();
	const textureNames = [
		...new Set(variants.flatMap(variant => variant.map(mesh => mesh.texture)))
	];
	const pendingTextures = textureNames.values();

	const loadNextTexture = async (): Promise<void> => {
		const next = pendingTextures.next();
		if (next.done) return;

		textureCache.set(next.value, await loadTexture(next.value));
		return await loadNextTexture();
	};

	// Load up to 4 textures concurrently
	await Promise.all(
		Array.from({ length: Math.min(4, textureNames.length) }, loadNextTexture)
	);

	// One material per texture and culling side, shared across variants.
	const materialCache = new Map<string, THREE.Material>();
	const getMaterial = ({ texture, doubleSided }: QuadMesh) => {
		const key = `${texture}:${doubleSided ? 'double' : 'front'}`;
		let material = materialCache.get(key);
		if (!material) {
			material = createTextureMaterial(textureCache.get(texture)!, doubleSided);
			materialCache.set(key, material);
		}
		return material;
	};

	return variants.map(variant => {
		const group = new THREE.Group();

		for (const meshDef of variant) {
			const geometry = createQuadGeometry(meshDef);
			const mesh = new THREE.Mesh(geometry, getMaterial(meshDef));
			group.add(mesh);
		}

		return group;
	});
};
