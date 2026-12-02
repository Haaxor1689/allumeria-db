import assert from 'node:assert/strict';
import { test } from 'node:test';

import blockModelsData from '#data/block_models.json';

import {
	BlockModelSchema,
	blockModels,
	blockModelsExt,
	exportModel,
	getModelFlags,
	getModelVariants,
	getQuadLighting,
	getModelQuads,
	getTextureIndices
} from './blockModel.ts';

const parseDataModel = (id: string) => {
	const data = blockModelsData.find(m => m.id === id);
	assert.ok(data);
	return BlockModelSchema.parse(data);
};

void test('all game models validate and preserve their geometry', () => {
	for (const data of blockModelsData) {
		const model = BlockModelSchema.parse(data);
		assert.deepEqual(model, data);
		assert.deepEqual(
			getModelVariants(model, i => `tex${i}`).flat(),
			getModelQuads(model).map(quad => ({
				vertices: quad.vertices,
				uvs: quad.uvs,
				texture: `tex${quad.textureIndex ?? 0}`,
				flag: quad.flag ?? 0,
				doubleSided: quad.doubleSided,
				uvOrigin: quad.uvOrigin
			}))
		);
		assert.ok(exportModel(model).includes('new BlockModelQuads()'));
	}
});

void test('all model definitions include collider-only models', () => {
	const model = blockModels.find(entry => entry.id === 'painting_child');
	assert.ok(model);
	assert.equal(model.colliders?.length, 1);
	assert.equal(model.cuboids?.length ?? 0, 0);
	assert.equal(model.quads?.length ?? 0, 0);
	assert.equal(
		blockModelsExt.some(entry => entry.id === model.id),
		false
	);
});

void test('invalid model fields are rejected by the schema', () => {
	for (const data of [
		{},
		{ cuboids: [{ from: [0, 0], to: [16, 16, 16] }] },
		{ cuboids: [{ from: [-1, 0, 0], to: [16, 16, 16] }] },
		{ cuboids: [{ from: [0.5, 0, 0], to: [16, 16, 16] }] },
		{ cuboids: [{ from: [0, 0, 0], to: [16, 16, 16], textureIndices: [0] }] },
		{ cuboids: [{ from: [0, 0, 0], to: [16, 16, 16], uvOffsets: [[0, 0]] }] },
		{
			cuboids: [{ from: [0, 0, 0], to: [16, 16, 16], uvBounds: [16, 16, 16] }]
		},
		{
			cuboids: [
				{ from: [0, 0, 0], to: [16, 16, 16], transform: [[1, 0, 0, 0]] }
			]
		},
		{ cuboids: [], quads: [{ vertices: [[0, 0, 0]] }] },
		{
			cuboids: [],
			colliders: [{ from: [0, 0, 0], to: [16, 16, 16], type: 'Unknown' }]
		},
		{ id: 'invalid', cuboids: [], meshes: [] }
	])
		assert.equal(
			BlockModelSchema.safeParse(data).success,
			false,
			JSON.stringify(data)
		);
});

void test('cube faces derive the same lighting as AddCuboid', () => {
	const cube = getModelQuads(parseDataModel('cube'));
	assert.deepEqual(
		cube.map(m => getQuadLighting(m).normal),
		[0, 1, 2, 3, 4, 5]
	);
	assert.ok(cube.every(m => getQuadLighting(m).flush));
	assert.ok(
		getModelQuads(parseDataModel('pulser')).every(
			m => !getQuadLighting(m).flush
		)
	);
});

void test('variants and texture slots include cuboids and hand-built quads only', () => {
	const stairs = parseDataModel('stair_model');
	assert.deepEqual(getTextureIndices(stairs), [0, 1, 2]);
	const variants = getModelVariants(stairs, i => `tex${i}`);
	assert.equal(variants.length, 6);
	assert.equal(variants.flat().length, (stairs.cuboids?.length ?? 0) * 6);
	assert.ok(variants[0]!.some(m => m.texture === 'tex2'));
	const mixed = parseDataModel('jelly_lamp');
	assert.equal(getModelVariants(mixed, () => 'texture').flat().length, 8);
	const emptyModel = { id: 'empty', cuboids: [], quads: [] };
	assert.deepEqual(getTextureIndices(emptyModel), [0]);
	assert.deepEqual(getModelFlags(emptyModel), []);
	assert.deepEqual(
		getModelVariants(emptyModel, () => 'missing'),
		[]
	);
});

void test('export preserves cuboid structure, face textures and actual collider bounds', () => {
	const code = exportModel(parseDataModel('slab_model'));
	assert.ok(code.startsWith('new BlockModelQuads()\n'));
	assert.doesNotMatch(code, /using |public |\/\/|UV\(/);
	assert.equal(code.match(/\.AddCuboid\(/g)?.length, 3);
	assert.doesNotMatch(code, /\.AddQuad\(/);
	assert.match(code, /new\(0, 0, 0, 16, 8, 16, textureIndices:/);
	assert.match(code, /textureIndices: \[0, 2, 1, 1, 1, 1\]/);
	assert.match(code, /\.AddCollider\(0f, 0f, 0f, 16f, 8f, 16f\)/);
	assert.equal(
		exportModel({ id: '1 my-model', cuboids: [] }),
		'new BlockModelQuads();\n'
	);
});

void test('export preserves transforms, inverted cuboids and pixel quad scaling', () => {
	const torch = exportModel(parseDataModel('torch'));
	assert.match(torch, /matrix: new\(/);
	assert.match(torch, /0\.9510565f/);
	const jelly = parseDataModel('jelly_lamp');
	const code = exportModel(jelly);
	assert.match(code, /\.AddInvertedCuboid\(new\(/);
	assert.equal(code.match(/\.AddQuad\(/g)?.length, jelly.quads?.length);
	assert.match(code, /new\(0f, 0f, 1f\)/);
	assert.match(code, /FaceUV\(0, 0, 16, 16\)/);
	const special = exportModel(parseDataModel('spike_trap'));
	assert.match(special, /Collider.ColliderType.NoPhysics/);
});

void test('custom cuboid options survive validation and are exported', () => {
	const input = {
		id: 'custom',
		cuboids: [
			{
				from: [1, 2, 3],
				to: [5, 10, 9],
				useAO: false,
				ignorePaint: true,
				noNormals: true,
				uvOffsets: Array.from({ length: 6 }, () => [2, -3]),
				flag: 9
			}
		],
		colliders: [{ from: [-1, 2, 3], to: [5, 10, 9], type: 'Trigger' }]
	};
	const model = BlockModelSchema.parse(input);
	assert.deepEqual(model, input);
	const code = exportModel(model);
	assert.match(
		code,
		/useAO: false, flag: 9, ignorePaint: true, noNormals: true/
	);
	assert.match(code, /uvOffsets: \[new\(2, -3\)/);
	assert.match(
		code,
		/\.AddCollider\(-1f, 2f, 3f, 6f, 8f, 6f, type: Collider.ColliderType.Trigger\)/
	);
	assert.equal(getModelVariants(model, () => 'texture').flat().length, 6);
});

void test('export omits explicit defaults and keeps non-default quad texture index zero', () => {
	assert.equal(
		exportModel({
			cuboids: [
				{
					from: [0, 0, 0],
					to: [16, 16, 16],
					useAO: true,
					flag: 0,
					ignorePaint: false,
					noNormals: false,
					textureIndices: [0, 0, 0, 0, 0, 0],
					uvOffsets: [
						[0, 0],
						[0, 0],
						[0, 0],
						[0, 0],
						[0, 0],
						[0, 0]
					],
					transform: [
						[0, 0, 0, 0],
						[0, 0, 0, 0],
						[0, 0, 0, 0],
						[0, 0, 0, 0]
					]
				}
			]
		}),
		'new BlockModelQuads()\n\t.AddCuboid(new(0, 0, 0, 16, 16, 16));\n'
	);
	const code = exportModel({
		cuboids: [],
		quads: [
			{
				vertices: [
					[16, 0, 16],
					[16, 16, 16],
					[16, 16, 0],
					[16, 0, 0]
				],
				uvs: [2, 3, 10, 9],
				textureIndex: 0,
				normal: 2,
				useAO: true,
				flag: 0,
				ignorePaint: false
			}
		]
	});
	assert.match(code, /\.AddQuad\(new\(\[/);
	assert.match(code, /FaceUV\(2, 7, 8, 6\), 2, textureIndex: 0/);
	assert.doesNotMatch(code, /useAO:|flag:|ignorePaint:|flush:|\bUV\(/);
});
