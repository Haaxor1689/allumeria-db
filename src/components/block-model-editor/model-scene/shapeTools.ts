import * as THREE from 'three';

import {
	getCuboidMatrix,
	toCuboidTransform,
	type BlockModel,
	type BlockModelCuboid,
	type BlockModelQuad,
	type Vec3
} from '#utils/blockModel.ts';

import type { ShapeKind, ShapePatch, ShapeSelection } from '../editorStore';

export type ShapeTool = 'move' | 'resize' | 'transform';

export const ShapeTools: Record<ShapeKind, readonly ShapeTool[]> = {
	quads: ['move', 'resize'],
	cuboids: ['move', 'resize', 'transform'],
	colliders: ['move', 'resize']
};

type Axis = 0 | 1 | 2;
const Axes = [0, 1, 2] as const;
const AxisNames = ['X', 'Y', 'Z'] as const;

const PIXELS_PER_BLOCK = 16;

// Snapping steps: the regular one, then the fine one.
type Steps = readonly [number, number];
const PixelSteps: Steps = [1, 0.25];
const TranslationSteps: Steps = [0.1, 0.025];
const DegreeSteps: Steps = [5, 1];
const pickStep = (steps: Steps, fine: boolean) => steps[fine ? 1 : 0];

type ToolEdit = { patch: ShapePatch; label: string };

export type ToolHandle = {
	/** Unique to the shape, the tool and the handle's role in it. */
	id: string;
	shape: 'arrow' | 'block' | 'ring' | 'cube';
	/** Small handles sit on a corner or a face rather than the shape centre. */
	small?: boolean;
	/** Axis the handle is coloured after; none when it affects all three. */
	axis?: Axis;
	/** Scene position, in blocks. */
	origin: Vec3;
	/** Unit scene vector the handle points along. */
	direction: Vec3;
	/**
	 * How a drag is measured: `axis` in blocks along the direction, `stretch`
	 * in handle lengths along it, `turn` in radians around it and `free` in
	 * handle lengths toward the top right of the screen.
	 */
	drag: 'axis' | 'stretch' | 'turn' | 'free';
	/** Edit for a drag of that amount; `fine` picks the smaller snapping step. */
	edit: (amount: number, fine: boolean) => ToolEdit;
};

const Precision = 1e7;
const Epsilon = 1e-6;

// Clears floating point noise and negative zero.
const clean = (value: number) => Math.round(value * Precision) / Precision + 0;
const snap = (value: number, step: number) =>
	clean(Math.round(value / step) * step);
const signed = (value: number) => (value > 0 ? `+${value}` : `${value}`);

const unit = (axis: Axis): Vec3 => [
	axis === 0 ? 1 : 0,
	axis === 1 ? 1 : 0,
	axis === 2 ? 1 : 0
];
const tuple = ({ x, y, z }: THREE.Vector3): Vec3 => [x, y, z];
const toScene = ([x, y, z]: Vec3): Vec3 => [
	x / PIXELS_PER_BLOCK,
	y / PIXELS_PER_BLOCK,
	z / PIXELS_PER_BLOCK
];
const middle = (a: Vec3, b: Vec3): Vec3 => [
	(a[0] + b[0]) / 2,
	(a[1] + b[1]) / 2,
	(a[2] + b[2]) / 2
];
const withAxis = (point: Vec3, axis: Axis, value: number): Vec3 => {
	const next: Vec3 = [...point];
	next[axis] = value;
	return next;
};
const shift = (point: Vec3, axis: Axis, delta: number) =>
	delta ? withAxis(point, axis, clean(point[axis] + delta)) : point;

const quadHandles = (
	key: string,
	index: number,
	{ vertices }: BlockModelQuad,
	tool: ShapeTool
): ToolHandle[] => {
	const [a, b, c, d] = vertices;
	// Moves the listed corners by a snapped number of pixels along one axis.
	const move =
		(axis: Axis, corners: readonly number[]) =>
		(amount: number, fine: boolean): ToolEdit => {
			const delta = snap(amount * PIXELS_PER_BLOCK, pickStep(PixelSteps, fine));
			const moved = (vertex: Vec3, corner: number) =>
				corners.includes(corner) ? shift(vertex, axis, delta) : vertex;
			return {
				label: `Move ${AxisNames[axis]}: ${signed(delta)}`,
				patch: {
					kind: 'quads',
					index,
					patch: {
						vertices: [moved(a, 0), moved(b, 1), moved(c, 2), moved(d, 3)]
					}
				}
			};
		};

	if (tool === 'move') {
		const origin = toScene(middle(middle(a, b), middle(c, d)));
		return Axes.map((axis): ToolHandle => ({
			id: `${key}:move:${axis}`,
			shape: 'arrow',
			axis,
			origin,
			direction: unit(axis),
			drag: 'axis',
			edit: move(axis, [0, 1, 2, 3])
		}));
	}
	if (tool === 'resize')
		return vertices.flatMap((vertex, corner) =>
			Axes.map((axis): ToolHandle => ({
				id: `${key}:corner:${corner}:${axis}`,
				shape: 'arrow',
				small: true,
				axis,
				origin: toScene(vertex),
				direction: unit(axis),
				drag: 'axis',
				edit: move(axis, [corner])
			}))
		);
	return [];
};

type Box = { from: Vec3; to: Vec3 };

type AxisFrame = {
	/** Unit scene vector of the model axis. */
	direction: Vec3;
	/** Scene length of one pixel along it; zero when the axis is flattened. */
	pixel: number;
};

/** How a box in model pixels is laid out in the scene and may be edited. */
type BoxFrame = {
	place: (point: Vec3) => Vec3;
	axes: readonly [AxisFrame, AxisFrame, AxisFrame];
	step: (fine: boolean) => number;
	min: number;
	max: number;
};

const sceneAxis = (axis: Axis): AxisFrame => ({
	direction: unit(axis),
	pixel: 1 / PIXELS_PER_BLOCK
});

// Colliders are axis aligned and take any coordinate.
const ColliderFrame: BoxFrame = {
	place: toScene,
	axes: [sceneAxis(0), sceneAxis(1), sceneAxis(2)],
	step: fine => pickStep(PixelSteps, fine),
	min: -Infinity,
	max: Infinity
};

// Cuboids follow their transform and are limited to whole byte coordinates.
const cuboidFrame = (matrix: THREE.Matrix4): BoxFrame => {
	const transformedAxis = (axis: Axis): AxisFrame => {
		const column = new THREE.Vector3().setFromMatrixColumn(matrix, axis);
		const length = column.length();
		return length > Epsilon
			? {
					direction: tuple(column.divideScalar(length)),
					pixel: length / PIXELS_PER_BLOCK
				}
			: { direction: unit(axis), pixel: 0 };
	};
	return {
		place: point =>
			tuple(new THREE.Vector3(...toScene(point)).applyMatrix4(matrix)),
		axes: [transformedAxis(0), transformedAxis(1), transformedAxis(2)],
		step: () => 1,
		min: 0,
		max: 255
	};
};

const boxHandles = (
	key: string,
	box: Box,
	frame: BoxFrame,
	tool: ShapeTool,
	patch: (box: Box) => ShapePatch
): ToolHandle[] => {
	if (tool !== 'move' && tool !== 'resize') return [];
	const { from, to } = box;
	const centre = middle(from, to);

	return Axes.flatMap((axis): ToolHandle[] => {
		const { direction, pixel } = frame.axes[axis];
		// A transform that flattens this axis leaves nothing to drag along.
		if (!pixel) return [];
		const name = AxisNames[axis];

		if (tool === 'move') {
			const low = Math.min(from[axis], to[axis]);
			const high = Math.max(from[axis], to[axis]);
			return [
				{
					id: `${key}:move:${axis}`,
					shape: 'arrow',
					axis,
					origin: frame.place(centre),
					direction,
					drag: 'axis',
					edit: (amount, fine) => {
						const delta = THREE.MathUtils.clamp(
							snap(amount / pixel, frame.step(fine)),
							frame.min - low,
							frame.max - high
						);
						return {
							label: `Move ${name}: ${signed(delta)}`,
							patch: patch({
								from: shift(from, axis, delta),
								to: shift(to, axis, delta)
							})
						};
					}
				}
			];
		}

		return (['to', 'from'] as const).map((side): ToolHandle => {
			const value = box[side][axis];
			const opposite = box[side === 'to' ? 'from' : 'to'][axis];
			// Faces point away from the opposite one; on a box without thickness
			// `to` takes the positive side.
			const outward =
				value === opposite
					? side === 'to'
						? 1
						: -1
					: value > opposite
						? 1
						: -1;
			return {
				id: `${key}:resize:${axis}:${side}`,
				shape: 'block',
				small: true,
				axis,
				origin: frame.place(withAxis(centre, axis, value)),
				direction:
					outward > 0
						? direction
						: [0 - direction[0], 0 - direction[1], 0 - direction[2]],
				drag: 'axis',
				edit: (amount, fine) => {
					const step = frame.step(fine);
					// The box never gets thinner than a step, unless it already is.
					const thinnest = Math.min(step, Math.abs(value - opposite));
					const dragged = THREE.MathUtils.clamp(
						value + outward * snap(amount / pixel, step),
						frame.min,
						frame.max
					);
					const limited =
						outward * (dragged - opposite) < thinnest
							? opposite + outward * thinnest
							: dragged;
					const moved = limited === value ? value : clean(limited);
					return {
						label: `Size ${name}: ${clean(Math.abs(moved - opposite))}`,
						patch: patch(
							side === 'to'
								? { from, to: withAxis(to, axis, moved) }
								: { from: withAxis(from, axis, moved), to }
						)
					};
				}
			};
		});
	});
};

const cuboidHandles = (
	key: string,
	index: number,
	cuboid: BlockModelCuboid,
	tool: ShapeTool
): ToolHandle[] => {
	const matrix = getCuboidMatrix(cuboid) ?? new THREE.Matrix4();
	const frame = cuboidFrame(matrix);
	const { from, to } = cuboid;
	const origin = frame.place(middle(from, to));

	// Without a change the transform is left exactly as it was.
	const transformed = (label: string, change?: THREE.Matrix4): ToolEdit => ({
		label,
		patch: {
			kind: 'cuboids',
			index,
			patch: {
				transform: change ? toCuboidTransform(change) : cuboid.transform
			}
		}
	});

	if (tool === 'transform') {
		const centre = new THREE.Vector3(...origin);
		return Axes.flatMap((axis): ToolHandle[] => {
			const { direction } = frame.axes[axis];
			const around = new THREE.Vector3(...direction);
			return [
				{
					id: `${key}:transform:translate:${axis}`,
					shape: 'arrow',
					axis,
					origin,
					direction,
					drag: 'axis',
					edit: (amount, fine) => {
						const delta = snap(
							amount * PIXELS_PER_BLOCK,
							pickStep(TranslationSteps, fine)
						);
						const label = `Translate ${AxisNames[axis]}: ${signed(delta)}`;
						if (!delta) return transformed(label);
						const translation = around
							.clone()
							.multiplyScalar(delta / PIXELS_PER_BLOCK);
						return transformed(
							label,
							new THREE.Matrix4()
								.makeTranslation(translation.x, translation.y, translation.z)
								.multiply(matrix)
						);
					}
				},
				{
					id: `${key}:transform:rotate:${axis}`,
					shape: 'ring',
					axis,
					origin,
					direction,
					drag: 'turn',
					edit: (amount, fine) => {
						const degrees = snap(
							THREE.MathUtils.radToDeg(amount),
							pickStep(DegreeSteps, fine)
						);
						const label = `Rotate ${AxisNames[axis]}: ${signed(degrees)}°`;
						if (!degrees) return transformed(label);
						const turn = new THREE.Matrix4().makeRotationAxis(
							around,
							THREE.MathUtils.degToRad(degrees)
						);
						// Turn around the cuboid centre rather than the scene origin.
						turn.setPosition(
							centre.clone().sub(centre.clone().applyMatrix4(turn))
						);
						return transformed(label, turn.multiply(matrix));
					}
				}
			];
		});
	}

	return boxHandles(key, { from, to }, frame, tool, box => ({
		kind: 'cuboids',
		index,
		patch: box
	}));
};

// Gizmo handles of a tool for the selected shape; none while it is hidden.
export const getToolHandles = (
	model: BlockModel | undefined,
	selection: ShapeSelection | undefined,
	tool: ShapeTool | undefined
): ToolHandle[] => {
	if (!model || !selection || !tool) return [];
	const { kind, index } = selection;
	const key = `${kind}:${index}`;

	if (kind === 'quads') {
		const quad = model.quads?.[index];
		return quad && !quad.hidden ? quadHandles(key, index, quad, tool) : [];
	}
	if (kind === 'cuboids') {
		const cuboid = model.cuboids?.[index];
		return cuboid && !cuboid.hidden
			? cuboidHandles(key, index, cuboid, tool)
			: [];
	}
	const collider = model.colliders?.[index];
	return collider && !collider.hidden
		? boxHandles(
				key,
				{ from: collider.from, to: collider.to },
				ColliderFrame,
				tool,
				box => ({ kind: 'colliders', index, patch: box })
			)
		: [];
};
