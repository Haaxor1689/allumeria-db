import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as THREE from 'three';

import {
	getCuboidMatrix,
	toCuboidTransform,
	type BlockModel,
	type BlockModelCuboid
} from '#utils/blockModel.ts';

import type { ShapeSelection } from '../editorStore.ts';
import { getToolHandles, type ShapeTool } from './shapeTools.ts';

const quad = { kind: 'quads', index: 0 } as const;
const cuboid = { kind: 'cuboids', index: 0 } as const;
const collider = { kind: 'colliders', index: 0 } as const;

const box: BlockModelCuboid = { from: [2, 0, 4], to: [6, 8, 12] };

const model = {
	id: 'model',
	quads: [
		{
			vertices: [
				[0, 0, 8],
				[0, 16, 8],
				[16, 16, 8],
				[16, 0, 8]
			]
		}
	],
	cuboids: [box],
	colliders: [{ from: [0, 0, 0], to: [16, 0.5, 16], type: 'Solid' }]
} satisfies BlockModel;

const withCuboid = (patch: Partial<BlockModelCuboid>): BlockModel => ({
	...model,
	cuboids: [{ ...box, ...patch }]
});

// Drags the handle whose id ends with the given role.
const drag = (
	selection: ShapeSelection,
	tool: ShapeTool,
	role: string,
	amount: number,
	{ fine = false, on = model as BlockModel } = {}
) => {
	const handle = getToolHandles(on, selection, tool).find(h =>
		h.id.endsWith(`:${role}`)
	);
	assert.ok(handle, `${tool} handle ${role}`);
	return handle.edit(amount, fine);
};

const dragTransform = (...args: Parameters<typeof drag>) => {
	const { patch, label } = drag(...args);
	assert.equal(patch.kind, 'cuboids');
	const transform =
		patch.kind === 'cuboids' ? patch.patch.transform : undefined;
	return { transform, label };
};

const pixels = (count: number) => count / 16;

void test('quad tools move the quad or one corner in snapped pixel steps', () => {
	assert.equal(getToolHandles(model, quad, 'move').length, 3);
	const resize = getToolHandles(model, quad, 'resize');
	assert.equal(resize.length, 12);
	assert.deepEqual(resize.at(-1)?.origin, [1, 0, 0.5]);

	assert.deepEqual(drag(quad, 'move', 'move:0', pixels(3.4)), {
		label: 'Move X: +3',
		patch: {
			...quad,
			patch: {
				vertices: [
					[3, 0, 8],
					[3, 16, 8],
					[19, 16, 8],
					[19, 0, 8]
				]
			}
		}
	});
	// Holding Shift snaps to quarter pixels.
	assert.equal(
		drag(quad, 'move', 'move:0', pixels(3.4), { fine: true }).label,
		'Move X: +3.5'
	);
	assert.deepEqual(drag(quad, 'resize', 'corner:2:1', pixels(-2)), {
		label: 'Move Y: -2',
		patch: {
			...quad,
			patch: {
				vertices: [
					[0, 0, 8],
					[0, 16, 8],
					[16, 14, 8],
					[16, 0, 8]
				]
			}
		}
	});
});

void test('cuboid move and resize keep whole pixels inside the byte range', () => {
	// Moving stops where the cuboid reaches the edge of the range.
	assert.deepEqual(drag(cuboid, 'move', 'move:0', -1), {
		label: 'Move X: -2',
		patch: { ...cuboid, patch: { from: [0, 0, 4], to: [4, 8, 12] } }
	});
	assert.deepEqual(drag(cuboid, 'resize', 'resize:1:to', pixels(4.8)), {
		label: 'Size Y: 13',
		patch: { ...cuboid, patch: { from: [2, 0, 4], to: [6, 13, 12] } }
	});
	// A face stops one pixel short of the opposite one.
	assert.deepEqual(drag(cuboid, 'resize', 'resize:1:to', -5).patch, {
		...cuboid,
		patch: { from: [2, 0, 4], to: [6, 1, 12] }
	});
	// The handle of the lower face points down the axis.
	const lower = getToolHandles(model, cuboid, 'resize').find(h =>
		h.id.endsWith(':resize:0:from')
	);
	assert.deepEqual(lower?.direction, [-1, 0, 0]);
	assert.deepEqual(lower?.origin, [pixels(2), pixels(4), pixels(8)]);
	assert.deepEqual(lower?.edit(1, false).patch, {
		...cuboid,
		patch: { from: [0, 0, 4], to: [6, 8, 12] }
	});

	// A transform changes how far a pixel reaches in the scene.
	const stretched = withCuboid({
		transform: [
			[2, 0, 0, 0],
			[0, 1, 0, 0],
			[0, 0, 1, 0],
			[0, 0, 0, 1]
		]
	});
	assert.equal(
		drag(cuboid, 'move', 'move:0', pixels(4), { on: stretched }).label,
		'Move X: +2'
	);
});

void test('transform rotation keeps the cuboid centre in place', () => {
	const centre = new THREE.Vector3(pixels(4), pixels(4), pixels(8));
	const assertCentred = (transform: BlockModelCuboid['transform']) => {
		const matrix = getCuboidMatrix({ ...box, transform });
		assert.ok(matrix);
		assert.ok(centre.clone().applyMatrix4(matrix).distanceTo(centre) < 1e-6);
		return matrix;
	};

	const turned = dragTransform(cuboid, 'transform', 'rotate:1', 0.8);
	assert.equal(turned.label, 'Rotate Y: +45°');
	// Rows hold the images of the model axes.
	assert.deepEqual(turned.transform?.[0], [0.7071068, 0, -0.7071068, 0]);
	assertCentred(turned.transform);
	assert.equal(
		dragTransform(cuboid, 'transform', 'rotate:1', 0.8, { fine: true }).label,
		'Rotate Y: +46°'
	);

	// Turning back removes the transform again.
	const rotated = withCuboid({ transform: turned.transform });
	assert.equal(
		dragTransform(cuboid, 'transform', 'rotate:1', -0.8, { on: rotated })
			.transform,
		undefined
	);
	// Without a change the transform is left untouched.
	assert.equal(
		dragTransform(cuboid, 'transform', 'rotate:0', 0.01, { on: rotated })
			.transform,
		turned.transform
	);
});

void test('transform translation writes only the matrix, with no coordinate limits', () => {
	const moved = drag(cuboid, 'transform', 'translate:0', -2);
	assert.equal(moved.label, 'Translate X: -32');
	assert.deepEqual(moved.patch, {
		...cuboid,
		patch: {
			transform: [
				[1, 0, 0, 0],
				[0, 1, 0, 0],
				[0, 0, 1, 0],
				[-2, 0, 0, 1]
			]
		}
	});
	const translated = withCuboid({
		transform: dragTransform(cuboid, 'transform', 'translate:0', -2).transform
	});
	assert.equal(
		dragTransform(cuboid, 'transform', 'translate:0', 2, { on: translated })
			.transform,
		undefined
	);
	assert.equal(
		dragTransform(cuboid, 'transform', 'translate:0', 0.001, { on: translated })
			.transform,
		translated.cuboids?.[0]?.transform
	);
	const fine = dragTransform(cuboid, 'transform', 'translate:1', pixels(3.41), {
		fine: true
	});
	assert.equal(fine.label, 'Translate Y: +3.4');
	assert.deepEqual(fine.transform?.[3], [0, pixels(3.4), 0, 1]);
});

void test('transform translation snaps to tenths of a model pixel', () => {
	for (const [amount, expected] of [
		[0.04, 0],
		[0.06, 0.1],
		[0.14, 0.1],
		[0.16, 0.2],
		[-0.06, -0.1],
		[-0.16, -0.2],
		[3.41, 3.4]
	] as const) {
		const result = dragTransform(
			cuboid,
			'transform',
			'translate:0',
			pixels(amount)
		);
		assert.equal(result.transform?.[3][0] ?? 0, pixels(expected));
	}
	const fine = dragTransform(cuboid, 'transform', 'translate:1', pixels(0.04), {
		fine: true
	});
	assert.equal(fine.label, 'Translate Y: +0.05');
	assert.deepEqual(fine.transform?.[3], [0, pixels(0.05), 0, 1]);
});

void test('combined transform handles preserve existing translation and scale', () => {
	const initial = new THREE.Matrix4()
		.makeRotationY(Math.PI / 4)
		.scale(new THREE.Vector3(2, 0.5, 1.5))
		.setPosition(1, -2, 3);
	const on = withCuboid({ transform: toCuboidTransform(initial) });
	const matrix = getCuboidMatrix(on.cuboids![0]!)!;
	const handles = getToolHandles(on, cuboid, 'transform');
	assert.equal(handles.length, 6);
	const arrows = handles.filter(handle => handle.shape === 'arrow');
	const rings = handles.filter(handle => handle.shape === 'ring');
	assert.equal(arrows.length, 3);
	assert.equal(rings.length, 3);
	const centre = new THREE.Vector3(
		pixels(4),
		pixels(4),
		pixels(8)
	).applyMatrix4(matrix);
	for (const handle of handles)
		assert.ok(new THREE.Vector3(...handle.origin).distanceTo(centre) < 1e-6);

	const direction = new THREE.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2);
	assert.ok(
		new THREE.Vector3(...arrows[0]!.direction).distanceTo(direction) < 1e-6
	);
	assert.deepEqual(arrows[0]!.direction, rings[0]!.direction);
	const moved = dragTransform(cuboid, 'transform', 'translate:0', 1, { on });
	const movedMatrix = getCuboidMatrix({ ...box, transform: moved.transform })!;
	assert.deepEqual(
		movedMatrix.elements.slice(0, 12),
		matrix.elements.slice(0, 12)
	);
	const newCentre = new THREE.Vector3(
		pixels(4),
		pixels(4),
		pixels(8)
	).applyMatrix4(movedMatrix);
	assert.ok(newCentre.distanceTo(centre.clone().add(direction)) < 1e-6);

	const translated = withCuboid({ transform: moved.transform });
	const turned = drag(cuboid, 'transform', 'rotate:1', Math.PI / 2, {
		on: translated
	});
	assert.equal(turned.patch.kind, 'cuboids');
	assert.deepEqual(Object.keys(turned.patch.patch), ['transform']);
	const turnedMatrix = getCuboidMatrix({
		...box,
		...(turned.patch.kind === 'cuboids' ? turned.patch.patch : {})
	})!;
	assert.ok(
		new THREE.Vector3(pixels(4), pixels(4), pixels(8))
			.applyMatrix4(turnedMatrix)
			.distanceTo(newCentre) < 1e-6
	);
	for (const axis of [0, 1, 2])
		assert.ok(
			Math.abs(
				new THREE.Vector3().setFromMatrixColumn(turnedMatrix, axis).length() -
					new THREE.Vector3().setFromMatrixColumn(matrix, axis).length()
			) < 1e-6
		);
});

void test('colliders take any coordinate and never get thinner than they are', () => {
	assert.deepEqual(drag(collider, 'move', 'move:1', -2), {
		label: 'Move Y: -32',
		patch: {
			...collider,
			patch: { from: [0, -32, 0], to: [16, -31.5, 16] }
		}
	});
	assert.equal(
		drag(collider, 'resize', 'resize:1:to', -1).label,
		'Size Y: 0.5'
	);
	assert.equal(
		drag(collider, 'resize', 'resize:1:to', pixels(1)).label,
		'Size Y: 1.5'
	);
	assert.equal(
		drag(collider, 'resize', 'resize:1:to', pixels(0.3), { fine: true }).label,
		'Size Y: 0.75'
	);
});

void test('handles exist only for tools of a visible shape', () => {
	assert.deepEqual(getToolHandles(model, quad, 'transform'), []);
	assert.deepEqual(getToolHandles(model, collider, 'transform'), []);
	assert.deepEqual(getToolHandles(model, { ...cuboid, index: 1 }, 'move'), []);
	assert.deepEqual(
		getToolHandles(withCuboid({ hidden: true }), cuboid, 'move'),
		[]
	);
	assert.deepEqual(
		getToolHandles(withCuboid({ hidden: true }), cuboid, 'transform'),
		[]
	);
});
