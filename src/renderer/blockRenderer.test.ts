import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { setTimeout } from 'node:timers/promises';

import * as THREE from 'three';

import blockModels from '#data/block_models.json';
import blocks from '#data/blocks.json';
import {
	blockModelsExt,
	getModelQuads,
	getModelVariants
} from '#utils/blockModel.ts';

import {
	buildBlockGroup,
	buildQuadGroups,
	getBlockVariants
} from './blockRenderer.ts';
import { configureBlockTexture } from './common/blockTexture.ts';
import { createNodeTextureLoader } from './node/textureLoader.ts';

void test('painting UV offsets retain atlas coordinates and extrude texture edges', async () => {
	const textureDir = resolve('public', 'assets', 'blocks');
	const loadTexture = createNodeTextureLoader(textureDir);
	const original = blockModelsExt.find(model => model.id === 'painting3x2')!;
	const cuboid = original.cuboids![0]!;
	const { uvOffsets: _offsets, ...reset } = cuboid;
	const variants = [cuboid, reset].map(shape =>
		getModelQuads({ cuboids: [shape] }).map(quad => ({
			vertices: quad.vertices,
			uvs: quad.uvs,
			texture: 'painting_horse',
			flag: 0
		}))
	);
	const groups = await buildQuadGroups(variants, loadTexture);
	const texture = await loadTexture('painting_horse');
	assert.equal(texture.wrapS, THREE.ClampToEdgeWrapping);
	assert.equal(texture.wrapT, THREE.ClampToEdgeWrapping);
	texture.updateMatrix();

	const sample = (
		variant: number,
		face: number,
		horizontal: number,
		vertical: number
	) => {
		const mesh = groups[variant]!.children[face];
		assert.ok(mesh instanceof THREE.Mesh);
		assert.ok(mesh.geometry instanceof THREE.BufferGeometry);
		const uv = mesh.geometry.getAttribute('uv');
		assert.ok(uv instanceof THREE.BufferAttribute);
		const u = THREE.MathUtils.lerp(uv.getX(0), uv.getX(3), horizontal);
		const v = THREE.MathUtils.lerp(uv.getY(0), uv.getY(1), vertical);
		const mapped = new THREE.Vector3(u, v, 1).applyMatrix3(texture.matrix);
		const x = Math.min(47, Math.max(0, Math.floor(mapped.x * 48)));
		const y = Math.min(31, Math.max(0, Math.floor((1 - mapped.y) * 32)));
		return [x, y];
	};

	// Face four is the front. Resetting the offset places its upper half
	// beyond the texture, while the original spans the entire image.
	assert.deepEqual(sample(0, 4, 0.51, 0.26), [24, 23]);
	assert.deepEqual(sample(0, 4, 0.51, 0.74), [24, 8]);
	assert.deepEqual(sample(1, 4, 0.51, 0.26), [24, 7]);
	assert.deepEqual(sample(1, 4, 0.51, 0.74), [24, 0]);
	// Removing offsets moves the top and back left of the texture.
	assert.deepEqual(sample(0, 5, 0.26, 0.49), [12, 16]);
	assert.deepEqual(sample(1, 5, 0.26, 0.49), [0, 0]);
	assert.deepEqual(sample(0, 0, 0.26, 0.5), [12, 31]);
	assert.deepEqual(sample(1, 0, 0.26, 0.5), [0, 15]);
	assert.deepEqual(sample(0, 1, 0.26, 0.5), [12, 31]);
	assert.deepEqual(sample(1, 1, 0.26, 0.5), [12, 15]);
	assert.deepEqual(sample(0, 2, 0.5, 0.49), [31, 16]);
	assert.deepEqual(sample(1, 2, 0.5, 0.49), [15, 0]);
	assert.deepEqual(sample(0, 3, 0.5, 0.49), [0, 16]);
	assert.deepEqual(sample(1, 3, 0.5, 0.49), [0, 0]);
});

void test('hand-built leaf quads sample the full texture without changing cuboid UVs', async () => {
	const loadTexture = createNodeTextureLoader(
		resolve('public', 'assets', 'blocks')
	);
	const texture = await loadTexture('birch_leaves');
	texture.updateMatrix();
	const block = blocks.find(block => block.id === 'leaves')!;
	const [leaves] = await buildBlockGroup(block, loadTexture);
	const model = blockModelsExt.find(model => model.id === 'fluffy_leaves')!;
	const [variant] = getModelVariants(
		{ ...model, cuboids: [{ from: [0, 0, 0], to: [16, 16, 16] }] },
		() => 'birch_leaves'
	);
	const [mixed] = await buildQuadGroups([variant!], loadTexture);

	const sampleV = (
		group: THREE.Group,
		index: number,
		fraction: number,
		expectedTexture = texture
	) => {
		const mesh = group.children[index];
		assert.ok(mesh instanceof THREE.Mesh);
		assert.ok(mesh.material instanceof THREE.MeshBasicMaterial);
		assert.equal(mesh.material.map, expectedTexture);
		assert.ok(mesh.geometry instanceof THREE.BufferGeometry);
		const uv = mesh.geometry.getAttribute('uv');
		assert.ok(uv instanceof THREE.BufferAttribute);
		const v = THREE.MathUtils.lerp(uv.getY(0), uv.getY(1), fraction);
		expectedTexture.updateMatrix();
		return new THREE.Vector3(0, v, 1).applyMatrix3(expectedTexture.matrix).y;
	};

	assert.ok(leaves && mixed);
	for (const group of [leaves, mixed]) {
		const index: number = group === mixed ? 6 : 0;
		assert.ok(Math.abs(sampleV(group, index, 0.25) - 0.25) < 0.005);
		assert.ok(Math.abs(sampleV(group, index, 0.75) - 0.75) < 0.005);
	}
	assert.ok(Math.abs(sampleV(mixed, 0, 0.25) - 0.625) < 0.005);
	assert.ok(Math.abs(sampleV(mixed, 0, 0.75) - 0.875) < 0.005);

	for (const height of [16, 48]) {
		const otherTexture = configureBlockTexture(new THREE.Texture(), 32, height);
		const [group] = await buildQuadGroups([variant!], async () => otherTexture);
		assert.ok(group);
		assert.ok(
			Math.abs(sampleV(group, 6, 0.25, otherTexture) - (1 - 24 / height)) <
				0.005
		);
		assert.ok(
			Math.abs(sampleV(group, 6, 0.75, otherTexture) - (1 - 8 / height)) < 0.005
		);
	}
});

void test('bed board quads align with the texture top in blocks and model previews', async () => {
	const loadTexture = createNodeTextureLoader(
		resolve('public', 'assets', 'blocks')
	);
	const block = blocks.find(block => block.id === 'bed')!;
	const model = blockModelsExt.find(model => model.id === 'bed')!;
	const groups = await buildBlockGroup(block, loadTexture);
	const previews = await buildQuadGroups(
		getModelVariants(model, index => block.textures[index]!),
		loadTexture
	);
	const boards = groups[0]!.children.filter(
		mesh =>
			mesh instanceof THREE.Mesh &&
			mesh.material instanceof THREE.MeshBasicMaterial &&
			mesh.material.side === THREE.DoubleSide
	);
	assert.equal(boards.length, 2);

	for (const [index, height] of [12, 14].entries()) {
		for (const mesh of [boards[index], previews[index]!.children.at(-1)]) {
			assert.ok(mesh instanceof THREE.Mesh);
			assert.ok(mesh.material instanceof THREE.MeshBasicMaterial);
			assert.ok(mesh.material.map);
			const texture = mesh.material.map;
			texture.updateMatrix();
			assert.ok(mesh.geometry instanceof THREE.BufferGeometry);
			const uv = mesh.geometry.getAttribute('uv');
			assert.ok(uv instanceof THREE.BufferAttribute);
			for (const [vertex, expectedRow] of [height, 0, 0, height].entries()) {
				const mapped: THREE.Vector3 = new THREE.Vector3(
					uv.getX(vertex),
					uv.getY(vertex),
					1
				).applyMatrix3(texture.matrix);
				const row: number = (1 - mapped.y) * 16;
				assert.ok(Math.abs(row - expectedRow) < 0.1);
			}
		}
	}
});

void test('cuboid UV starts use the game signed 16-bit range', () => {
	const offset: [number, number] = [32768, -32769];
	const faces = getModelQuads({
		cuboids: [
			{
				from: [0, 0, 0],
				to: [1, 1, 1],
				uvOffsets: [offset, offset, offset, offset, offset, offset]
			}
		]
	});
	assert.deepEqual(faces[4]!.uvs, [-32768, 32767, -32767, 32768]);
});

void test('block textures overlap within a four-load cap and preserve mesh order', async () => {
	const block = blocks.find(block => block.id === 'bed')!;
	const variants = getBlockVariants(block);
	const textures = new Map<string | number, THREE.Texture>();
	let active = 0;
	let peak = 0;
	const groups = await buildBlockGroup(block, async name => {
		assert.ok(!textures.has(name), `duplicate load for ${name}`);
		const texture = new THREE.Texture();
		textures.set(name, texture);
		peak = Math.max(peak, ++active);
		await setTimeout(textures.size % 2 === 0 ? 5 : 10);
		active--;
		return texture;
	});

	assert.equal(peak, 4);
	assert.equal(active, 0);
	assert.equal(
		textures.size,
		new Set(variants.flatMap(variant => variant.map(mesh => mesh.texture))).size
	);
	assert.equal(groups.length, variants.length);
	for (const [index, variant] of variants.entries()) {
		const group = groups[index]!;
		assert.equal(group.children.length, variant.length);
		for (const [meshIndex, definition] of variant.entries()) {
			const mesh = group.children[meshIndex];
			assert.ok(mesh instanceof THREE.Mesh);
			assert.ok(mesh.material instanceof THREE.MeshBasicMaterial);
			assert.equal(mesh.material.map, textures.get(definition.texture));
			assert.deepEqual(
				mesh.geometry.getAttribute('position').array,
				new Float32Array(definition.vertices.flat())
			);
		}
	}
});

void test('variants sharing a texture also share one loaded material', async () => {
	const block = {
		id: 'shared-sign',
		class: 'Block',
		blockModel: 'sign',
		textures: Array.from({ length: 8 }, () => 'shared')
	};
	let calls = 0;
	const groups = await buildBlockGroup(block, async () => {
		calls++;
		await setTimeout(5);
		return new THREE.Texture();
	});
	assert.equal(calls, 1);
	const meshes = groups.flatMap(group => group.children);
	assert.ok(meshes.length > 1);
	const first = meshes[0];
	assert.ok(first instanceof THREE.Mesh);
	for (const mesh of meshes) {
		assert.ok(mesh instanceof THREE.Mesh);
		assert.equal(mesh.material, first.material);
	}
});

void test('texture errors reject the build and all started loads are observed', async () => {
	const block = blocks.find(block => block.id === 'bed')!;
	const error = new Error('Texture load failed');
	let calls = 0;
	let settled = 0;
	await assert.rejects(
		buildBlockGroup(block, async () => {
			calls++;
			await setTimeout(5);
			settled++;
			throw error;
		}),
		err => err === error
	);
	await setTimeout(10);
	assert.equal(calls, 4);
	assert.equal(settled, calls);
});

void test('a block with no meshes starts no texture loads', async () => {
	const groups = await buildBlockGroup(
		{ id: 'empty', class: 'Block', blockModel: 'not-a-model', textures: [] },
		async () => {
			assert.fail('No texture should be loaded');
		}
	);
	assert.deepEqual(groups, []);
});

const modelVariants = (blockModel: string, textures = ['texture']) =>
	getBlockVariants({ id: blockModel, class: 'Block', blockModel, textures });

void test('unassigned block textures use numeric slots and retain the first-asset fallback', () => {
	assert.ok(
		getBlockVariants({ id: 'numeric', textures: [3] })[0]?.every(
			quad => quad.texture === 3
		)
	);
	const model = blockModelsExt.find(model => model.id === 'sixSided')!;
	assert.deepEqual(
		getModelVariants(model)[0]?.map(quad => quad.texture),
		[0, 1, 2, 3, 4, 5]
	);
	assert.deepEqual(
		modelVariants('sixSided', [])[0]?.map(quad => quad.texture),
		[0, 1, 2, 3, 4, 5]
	);
	assert.ok(
		modelVariants('sixSided', ['shared'])[0]?.every(
			quad => quad.texture === 'shared'
		)
	);
	assert.deepEqual(
		modelVariants('door', [])[0]?.map(quad => quad.texture),
		[1, 1, 1, 3, 1, 1, 0, 0, 0, 2, 0, 0]
	);
	for (const [slot, variant] of modelVariants('sign', []).entries())
		assert.ok(variant.every(quad => quad.texture === slot));
});

void test('numeric slots and same-named assets retain separate textures and materials', async () => {
	const [variant] = getModelVariants(
		{
			id: 'mixed',
			cuboids: [
				{
					from: [0, 0, 0],
					to: [16, 16, 16],
					textureIndices: [0, 1, 0, 1, 0, 1]
				}
			]
		},
		index => (index === 0 ? 0 : '0')
	);
	assert.ok(variant);
	const textures = new Map<string | number, THREE.Texture>();
	const [group] = await buildQuadGroups([variant], async ref => {
		const texture = new THREE.Texture();
		textures.set(ref, texture);
		return texture;
	});
	assert.equal(textures.size, 2);
	assert.ok(group);
	for (const [index, child] of group.children.entries()) {
		assert.ok(child instanceof THREE.Mesh);
		assert.ok(child.material instanceof THREE.MeshBasicMaterial);
		assert.equal(child.material.map, textures.get(index % 2 === 0 ? 0 : '0'));
	}
});

void test('default cuboid expands into six outward-facing unit-block faces', () => {
	const [variant] = modelVariants('cube');
	assert.ok(variant);
	assert.equal(variant.length, 6);
	assert.deepEqual(variant[0]?.vertices, [
		[1, 1, 0],
		[1, 1, 1],
		[0, 1, 1],
		[0, 1, 0]
	]);
	const expectedNormals = [
		[0, 1, 0],
		[0, -1, 0],
		[1, 0, 0],
		[-1, 0, 0],
		[0, 0, 1],
		[0, 0, -1]
	];
	for (const [index, quad] of variant.entries()) {
		const [a, b, c] = quad.vertices.map(vertex => new THREE.Vector3(...vertex));
		assert.ok(a && b && c);
		assert.deepEqual(
			c
				.clone()
				.sub(a)
				.cross(b.clone().sub(a))
				.normalize()
				.toArray()
				.map(value => value || 0),
			expectedNormals[index]
		);
		assert.deepEqual(quad.uvs, [0, 0, 16, 16]);
		assert.equal(quad.texture, 'texture');
	}
});

void test('cuboid face textures and UV offsets retain game face ordering', () => {
	const sixSided = modelVariants('sixSided', [
		'up',
		'down',
		'east',
		'west',
		'south',
		'north'
	]);
	assert.deepEqual(
		sixSided[0]?.map(quad => quad.texture),
		['up', 'down', 'east', 'west', 'south', 'north']
	);
	const chair = modelVariants('chair')[0]!;
	assert.equal(chair.length, 36);
	assert.deepEqual(
		chair.slice(-6).map(quad => quad.uvs),
		[
			[1, 1, 15, 4],
			[1, 1, 15, 4],
			[12, 1, 15, 12],
			[1, 1, 4, 12],
			[1, 1, 15, 12],
			[1, 1, 15, 12]
		]
	);
	assert.equal(
		Math.max(...chair.flatMap(quad => quad.vertices.map(vertex => vertex[1]))),
		20 / 16
	);
});

void test('cuboid transforms apply once using OpenTK row-vector convention', () => {
	const torch = modelVariants('torch');
	assert.equal(torch[0]?.length, 6);
	assert.equal(torch[1]?.length, 12);
	const transformedTop = torch[1]![6]!.vertices[0];
	assert.ok(Math.abs(transformedTop[0] - 9 / 16) < 1e-7);
	assert.ok(
		Math.abs(
			transformedTop[1] -
				((9 / 16) * 0.95105654 - (7 / 16) * 0.309017 + 0.17898023)
		) < 1e-7
	);
	assert.ok(
		Math.abs(
			transformedTop[2] -
				((9 / 16) * 0.309017 + (7 / 16) * 0.95105654 - 0.38003677)
		) < 1e-7
	);
});

void test('inverted cuboids reverse winding and mixed models retain hand-built quads', () => {
	const jelly = modelVariants('jelly_lamp')[0]!;
	assert.equal(jelly.length, 8);
	assert.deepEqual(jelly[0]?.vertices, [
		[3 / 16, 13 / 16, 3 / 16],
		[3 / 16, 13 / 16, 13 / 16],
		[13 / 16, 13 / 16, 13 / 16],
		[13 / 16, 13 / 16, 3 / 16]
	]);
	assert.deepEqual(jelly[6]?.vertices, [
		[0, 0, 1],
		[0, 1, 1],
		[1, 1, 0],
		[1, 0, 0]
	]);
	assert.ok(jelly.slice(0, 6).every(quad => !quad.doubleSided));
	assert.ok(jelly.slice(6).every(quad => quad.doubleSided));
	assert.deepEqual(
		modelVariants('growing_pumpkin').map(variant => variant.length),
		[4, 10, 10, 10]
	);
});

void test('cuboid faces are culled by winding while hand-built quads render both sides', async () => {
	const block = {
		id: 'jelly',
		class: 'Block',
		blockModel: 'jelly_lamp',
		textures: ['shared']
	};
	let calls = 0;
	const [group] = await buildBlockGroup(block, async () => {
		calls++;
		return new THREE.Texture();
	});
	assert.equal(calls, 1);
	assert.ok(group);
	const sides = group.children.map(child => {
		assert.ok(child instanceof THREE.Mesh);
		assert.ok(child.material instanceof THREE.MeshBasicMaterial);
		return child.material.side;
	});
	assert.deepEqual(sides.slice(0, 6), Array(6).fill(THREE.FrontSide));
	assert.deepEqual(sides.slice(6), Array(2).fill(THREE.DoubleSide));
	assert.equal(
		new Set(group.children.map(child => (child as THREE.Mesh).material)).size,
		2
	);
});

void test('transformed exported quads are scaled once and retain out-of-block coordinates', () => {
	const model = blockModels.find(model => model.id === 'fluffy_leaves')!;
	const variants = modelVariants('fluffy_leaves');
	assert.equal(variants[0]?.length, model.quads!.length);
	assert.deepEqual(
		variants[0]?.map(quad => quad.vertices),
		model.quads!.map(quad =>
			quad.vertices.map(vertex => vertex.map(value => value / 16))
		)
	);
	assert.ok(
		variants[0]!.some(quad =>
			quad.vertices.some(vertex => vertex.some(value => value < 0 || value > 1))
		)
	);
});

void test('door and bed assembly offsets remain one block after model-unit conversion', () => {
	const door = modelVariants('door', [
		'lower',
		'upper',
		'lower-back',
		'upper-back'
	])[0]!;
	assert.equal(door.length, 12);
	assert.deepEqual(
		door[6]?.vertices,
		door[0]!.vertices.map(([x, y, z]) => [x, y + 1, z])
	);
	assert.equal(door[0]?.texture, 'upper');
	assert.equal(door[6]?.texture, 'lower');
	const bed = modelVariants('bed')[0]!;
	assert.equal(bed.length, 58);
	assert.equal(
		Math.max(...bed.flatMap(quad => quad.vertices.map(vertex => vertex[0]))),
		2
	);
});

void test('collider metadata never generates visible geometry', () => {
	for (const model of blockModels) {
		if (['door', 'bed', 'spike_trap'].includes(model.id)) continue;
		const variants = modelVariants(model.id);
		assert.equal(
			variants.flat().length,
			(model.cuboids?.length ?? 0) * 6 + (model.quads?.length ?? 0),
			`Unexpected visible geometry for ${model.id}`
		);
	}
});

void test('default cuboid UV mapping and transforms preserve non-default inputs', () => {
	const quads = getModelQuads({
		cuboids: [
			{
				from: [1, 2, 3],
				to: [5, 10, 9],
				uvOffsets: [
					[2, 3],
					[2, 3],
					[2, 3],
					[2, 3],
					[2, 3],
					[2, 3]
				],
				textureIndices: [5, 4, 3, 2, 1, 0],
				flag: 7,
				transform: [
					[1, 0, 0, 0],
					[0, 1, 0, 0],
					[0, 0, 1, 0],
					[2, 3, 4, 1]
				]
			}
		]
	});
	assert.deepEqual(
		quads.map(quad => quad.uvs),
		[
			[9, 6, 13, 12],
			[3, 6, 7, 12],
			[5, 5, 11, 13],
			[5, 5, 11, 13],
			[3, 5, 7, 13],
			[9, 5, 13, 13]
		]
	);
	assert.deepEqual(quads[0]?.vertices[0], [
		5 / 16 + 2,
		10 / 16 + 3,
		3 / 16 + 4
	]);
	assert.deepEqual(
		quads.map(quad => quad.textureIndex),
		[5, 4, 3, 2, 1, 0]
	);
	assert.ok(quads.every(quad => quad.flag === 7));
});
