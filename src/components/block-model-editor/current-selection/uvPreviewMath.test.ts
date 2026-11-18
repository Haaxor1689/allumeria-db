import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getModelQuads, type BlockModelCuboid } from '#utils/blockModel.ts';

import {
	getUVPreviewFrame,
	getUVPreviewRect,
	offsetFromDrag,
	quadUVCornerFromDrag
} from './uvPreviewMath.ts';

void test('UV preview keeps out-of-bounds selections and uses the game V origin', () => {
	assert.deepEqual(getUVPreviewRect([-32, 0, 16, 1]), {
		x: -32,
		y: 15,
		width: 48,
		height: 1
	});
	assert.deepEqual(getUVPreviewRect([0, -16, 48, 16]), {
		x: 0,
		y: 0,
		width: 48,
		height: 32
	});
});

void test('preview fits non-square textures and full faces outside the image', () => {
	for (const { width, height, uvs } of [
		{ width: 48, height: 32, uvs: [-32, 0, 16, 1] },
		{ width: 16, height: 64, uvs: [40, -80, 72, -48] },
		{ width: 16, height: 16, uvs: [2, 4, 3, 5] }
	] as const) {
		const rect = getUVPreviewRect([...uvs]);
		const frame = getUVPreviewFrame(width, height, rect);
		assert.ok(frame.x < 0 && frame.y < 0);
		assert.ok(frame.x + frame.size > width);
		assert.ok(frame.y + frame.size > height);
		assert.ok(frame.x < rect.x && frame.y < rect.y);
		assert.ok(frame.x + frame.size > rect.x + rect.width);
		assert.ok(frame.y + frame.size > rect.y + rect.height);
	}
});

void test('UV dragging follows the rendered orientation and stays in int32 range', () => {
	assert.deepEqual(offsetFromDrag([4, 5], 1, 20, 10, 160, 16), [6, 4]);
	for (const face of [0, 2, 5])
		assert.deepEqual(offsetFromDrag([4, 5], face, 20, 10, 160, 16), [2, 4]);
	assert.deepEqual(offsetFromDrag([0, 0], 1, 20, 10, 160, 48), [6, -3]);
	assert.deepEqual(offsetFromDrag([0, 0], 1, 20, 10, 160, 80), [10, -5]);
	assert.deepEqual(
		offsetFromDrag([2147483647, -2147483648], 1, 160, 160, 160, 16),
		[2147483647, -2147483648]
	);
});

void test('quad UV corner dragging moves only the selected corner', () => {
	assert.deepEqual(
		quadUVCornerFromDrag([0, 0, 16, 16], 0, 20, 10, 160, 16),
		[2, -1, 16, 16]
	);
	assert.deepEqual(
		quadUVCornerFromDrag([20, 12, -10, -20], 1, -1, -1, 1, 1),
		[20, 12, -11, -19]
	);
	assert.deepEqual(
		quadUVCornerFromDrag([0, 0, 16, 16], 0, 20, -20, 1, 1),
		[20, 20, 16, 16]
	);
});

void test('quad UV corner dragging clamps both coordinates to the short range', () => {
	assert.deepEqual(
		quadUVCornerFromDrag([32760, -32760, 0, 0], 0, 20, 20, 1, 1),
		[32767, -32768, 0, 0]
	);
	assert.deepEqual(
		quadUVCornerFromDrag([0, 0, -32760, 32760], 1, -20, -20, 1, 1),
		[0, 0, -32768, 32767]
	);
});

void test('dragged UV rectangles follow all cuboid faces and shared origin', () => {
	const cuboid: BlockModelCuboid = {
		from: [1, 2, 3],
		to: [5, 8, 10]
	};
	const before = getModelQuads({ cuboids: [cuboid] });
	for (let face = 0; face < 6; face++) {
		const uvOffsets: NonNullable<BlockModelCuboid['uvOffsets']> = [
			[0, 0],
			[0, 0],
			[0, 0],
			[0, 0],
			[0, 0],
			[0, 0]
		];
		uvOffsets[face] = offsetFromDrag([0, 0], face, 20, 10, 160, 16);
		const after = getModelQuads({ cuboids: [{ ...cuboid, uvOffsets }] });
		const oldUV = before[face]!.uvs!;
		const newUV = after[face]!.uvs!;
		assert.deepEqual(newUV, [
			oldUV[0] + 2,
			oldUV[1] - 1,
			oldUV[2] + 2,
			oldUV[3] - 1
		]);
	}
});
