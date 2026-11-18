import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as THREE from 'three';

import { getCuboidMatrix, type BlockModel } from '#utils/blockModel.ts';

import type { ShapePatch } from '../editorStore.ts';
import { createGizmo } from './gizmo.ts';
import { getToolHandles, type ToolHandle } from './shapeTools.ts';

const WIDTH = 800;
const HEIGHT = 600;

type Point = [number, number, number];

// A gizmo on a canvas stand-in, seen from five blocks down the Z axis.
const setup = (centre: Point = [0, 0, 0]) => {
	const camera = new THREE.PerspectiveCamera(40, WIDTH / HEIGHT, 0.01, 1000);
	camera.position.set(centre[0], centre[1], centre[2] + 5);
	camera.lookAt(...centre);
	camera.updateMatrixWorld();

	const listeners = new Map<string, (event: PointerEvent) => void>();
	const canvas = {
		style: { cursor: '' },
		clientHeight: HEIGHT,
		getBoundingClientRect: () => ({
			left: 0,
			top: 0,
			width: WIDTH,
			height: HEIGHT
		}),
		addEventListener: (type: string, listener: (event: PointerEvent) => void) =>
			listeners.set(type, listener),
		removeEventListener: (type: string) => listeners.delete(type),
		setPointerCapture: () => {},
		hasPointerCapture: () => false,
		releasePointerCapture: () => {}
	};

	const edits: { patch: ShapePatch; transactionId: string }[] = [];
	const statuses: (string | undefined)[] = [];
	const gizmo = createGizmo({
		scene: new THREE.Scene(),
		camera,
		canvas: canvas as unknown as HTMLCanvasElement,
		onEdit: (patch, transactionId) => edits.push({ patch, transactionId }),
		onStatus: status => statuses.push(status)
	});

	// Sends a pointer event aimed at a scene position and tells whether the
	// gizmo kept it from the listeners after it.
	const send = (type: string, point: Point) => {
		const { x, y } = new THREE.Vector3(...point).project(camera);
		let kept = false;
		listeners.get(type)?.({
			clientX: ((x + 1) / 2) * WIDTH,
			clientY: ((1 - y) / 2) * HEIGHT,
			button: 0,
			buttons: 0,
			pointerId: 1,
			pointerType: 'mouse',
			shiftKey: false,
			preventDefault: () => {},
			stopImmediatePropagation: () => {
				kept = true;
			}
		} as unknown as PointerEvent);
		return kept;
	};

	return { gizmo, canvas, send, edits, statuses };
};

// A handle recording the amounts it is dragged by; its edit changes with
// every whole pixel.
const createHandle = (overrides: Partial<ToolHandle> = {}) => {
	const amounts: number[] = [];
	const handle: ToolHandle = {
		id: 'handle',
		shape: 'arrow',
		origin: [0, 0, 0],
		direction: [1, 0, 0],
		drag: 'axis',
		edit: amount => {
			amounts.push(amount);
			return {
				label: `${amount}`,
				patch: {
					kind: 'colliders',
					index: 0,
					patch: { from: [Math.round(amount * 16) + 0, 0, 0] }
				}
			};
		},
		...overrides
	};
	return { handle, amounts };
};

const assertClose = (actual: number | undefined, expected: number) => {
	assert.ok(
		actual !== undefined && Math.abs(actual - expected) < 1e-2,
		`${actual} is not close to ${expected}`
	);
};

void test('an arrow drag measures the distance along it as a single transaction', () => {
	const { gizmo, canvas, send, edits, statuses } = setup();
	const { handle, amounts } = createHandle();
	gizmo.setHandles([handle]);

	// A press beside the handle is left to the camera controls.
	assert.equal(send('pointerdown', [0, 1, 0]), false);
	assert.equal(send('pointermove', [0.3, 0, 0]), false);
	assert.equal(canvas.style.cursor, 'grab');

	assert.equal(send('pointerdown', [0.3, 0, 0]), true);
	assert.equal(canvas.style.cursor, 'grabbing');
	assert.equal(send('pointermove', [1.3, 0, 0]), true);
	assertClose(amounts.at(-1), 1);
	assert.deepEqual(edits.at(-1)?.patch, {
		kind: 'colliders',
		index: 0,
		patch: { from: [16, 0, 0] }
	});
	// A move that does not change the edit is not sent again.
	send('pointermove', [1.31, 0, 0]);
	assert.equal(edits.length, 1);
	// Only the distance along the handle counts.
	send('pointermove', [0.3, 0.5, 0]);
	assertClose(amounts.at(-1), 0);
	assert.equal(edits.length, 2);
	assert.equal(send('pointerup', [0.3, 0.5, 0]), true);
	assert.equal(statuses.at(-1), undefined);

	send('pointerdown', [0.3, 0, 0]);
	send('pointermove', [0.8, 0, 0]);
	send('pointerup', [0.8, 0, 0]);
	const [first, second, third] = edits.map(edit => edit.transactionId);
	assert.equal(first, second);
	assert.notEqual(second, third);

	gizmo.dispose();
	assert.equal(canvas.style.cursor, '');
});

void test('rings turn counter-clockwise around their axis with the pointer', () => {
	const { gizmo, send } = setup();
	const facing = createHandle({
		shape: 'ring',
		drag: 'turn',
		direction: [0, 0, 1]
	});
	gizmo.setHandles([facing.handle]);
	// Search outward for the ring, which has a fixed size on screen.
	let radius = 0.2;
	while (radius < 1 && !send('pointerdown', [radius, 0, 0])) radius += 0.01;
	assert.ok(radius < 1);
	send('pointermove', [0, radius, 0]);
	assertClose(facing.amounts.at(-1), Math.PI / 2);
	// Turns add up beyond a full one.
	for (const point of [
		[-radius, 0, 0],
		[0, -radius, 0],
		[radius, 0, 0],
		[0, radius, 0]
	] satisfies Point[])
		send('pointermove', point);
	assertClose(facing.amounts.at(-1), Math.PI * 2.5);
	send('pointerup', [0, radius, 0]);

	// A ring seen edge-on turns with its near side following the pointer.
	const edge = createHandle({
		shape: 'ring',
		drag: 'turn',
		direction: [0, 1, 0]
	});
	gizmo.setHandles([edge.handle]);
	assert.equal(send('pointerdown', [0, 0, 0]), true);
	send('pointermove', [0.1, 0, 0]);
	const turned = edge.amounts.at(-1);
	assert.ok(turned !== undefined && turned > 0);
	send('pointermove', [0.2, 0, 0]);
	assertClose(edge.amounts.at(-1), turned * 2);
	send('pointermove', [-0.1, 0, 0]);
	assertClose(edge.amounts.at(-1), -turned);
});

void test('combined transform arrows and rings stay draggable across model updates', () => {
	const selection = { kind: 'cuboids', index: 0 } as const;
	let model: BlockModel = {
		id: 'combined',
		cuboids: [{ from: [0, 0, 0], to: [16, 16, 16] }]
	};
	const { gizmo, send, edits, statuses } = setup([0.5, 0.5, 0.5]);
	const refresh = () => {
		const edit = edits.at(-1);
		if (edit?.patch.kind === 'cuboids')
			model = {
				...model,
				cuboids: [{ ...model.cuboids![0]!, ...edit.patch.patch }]
			};
		gizmo.setHandles(getToolHandles(model, selection, 'transform'));
	};
	refresh();

	assert.equal(send('pointerdown', [0.99, 0.5, 0.5]), true);
	assert.equal(statuses.at(-1), 'Translate X: 0');
	send('pointermove', [1.49, 0.5, 0.5]);
	refresh();
	send('pointermove', [1.99, 0.5, 0.5]);
	refresh();
	send('pointerup', [1.99, 0.5, 0.5]);
	assert.equal(edits.length, 2);
	assert.equal(edits[0]?.transactionId, edits[1]?.transactionId);
	assert.deepEqual(model.cuboids?.[0]?.transform?.[3], [1, 0, 0, 1]);

	assert.equal(send('pointerdown', [1.79, 0.79, 0.5]), true);
	assert.equal(statuses.at(-1), 'Rotate Z: 0°');
	send('pointermove', [1.21, 0.79, 0.5]);
	refresh();
	send('pointerup', [1.21, 0.79, 0.5]);
	assert.equal(edits.length, 3);
	assert.notEqual(edits[1]?.transactionId, edits[2]?.transactionId);
	const cuboid = model.cuboids![0]!;
	assert.deepEqual(cuboid.from, [0, 0, 0]);
	assert.deepEqual(cuboid.to, [16, 16, 16]);
	const matrix = getCuboidMatrix(cuboid)!;
	assert.deepEqual(matrix.elements.slice(0, 4), [0, 1, 0, 0]);
	assert.ok(
		new THREE.Vector3(0.5, 0.5, 0.5)
			.applyMatrix4(matrix)
			.distanceTo(new THREE.Vector3(1.5, 0.5, 0.5)) < 1e-6
	);
	gizmo.dispose();
});

void test('a handle pointing at the camera gives way to the one behind it', () => {
	const { gizmo, send } = setup();
	const toward = createHandle({
		id: 'toward',
		shape: 'block',
		drag: 'stretch',
		direction: [0, 0, 1]
	});
	const cube = createHandle({ id: 'cube', shape: 'cube', drag: 'free' });
	gizmo.setHandles([toward.handle, cube.handle]);

	assert.equal(send('pointerdown', [0, 0, 0]), true);
	// The cube grows when dragged toward the top right of the screen.
	send('pointermove', [0.2, 0.1, 0]);
	const grown = cube.amounts.at(-1);
	assert.ok(grown !== undefined && grown > 0);
	send('pointermove', [-0.2, -0.1, 0]);
	assertClose(cube.amounts.at(-1), -grown);
	assert.deepEqual(toward.amounts, []);
});
