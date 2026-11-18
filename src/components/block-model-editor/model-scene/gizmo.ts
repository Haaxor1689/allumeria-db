import * as THREE from 'three';

import type { ShapePatch } from '../editorStore';
import type { ToolHandle } from './shapeTools';

const AXIS_COLORS = [0xff5a5a, 0x5ad65a, 0x5a9bff] as const;
const NEUTRAL_COLOR = 0xe8e8e8;
const ACTIVE_COLOR = 0xffe95a;
// Above the selection highlight.
const RENDER_ORDER = 30;

// Handle sizes in screen pixels.
const LARGE_LENGTH = 84;
const SMALL_LENGTH = 40;
const CENTRE_GAP = 10;
const RING_RADIUS = 68;
const LINE_RADIUS = 1.25;
const PICK_RADIUS = 8;

// Furthest a single drag along an axis reaches, in blocks or handle lengths.
const MAX_DRAG = 16;
// Squared sine of the angle between a handle and the line of sight. Handles
// closer to it than about 11° are hidden: no drag on screen runs along them.
const MIN_VISIBLE_STEEPNESS = 0.04;
// A pointer looking almost exactly along the handle cannot be measured.
const MIN_STEEPNESS = 0.003;
// Rings facing the camera less than this are seen edge-on.
const MIN_RING_FACING = 0.3;

const UP = new THREE.Vector3(0, 1, 0);

type Parts = { visible: THREE.BufferGeometry[]; pick: THREE.BufferGeometry };

const line = (from: number, to: number, radius: number) =>
	new THREE.CylinderGeometry(radius, radius, to - from, 8).translate(
		0,
		(from + to) / 2,
		0
	);

// Geometry in screen pixels pointing along +Y, with a thicker shape to pick.
const createParts = (shape: ToolHandle['shape'], small: boolean): Parts => {
	if (shape === 'ring')
		return {
			visible: [
				new THREE.TorusGeometry(RING_RADIUS, LINE_RADIUS, 6, 72).rotateX(
					Math.PI / 2
				)
			],
			pick: new THREE.TorusGeometry(RING_RADIUS, PICK_RADIUS, 6, 36).rotateX(
				Math.PI / 2
			)
		};
	if (shape === 'cube')
		return {
			visible: [new THREE.BoxGeometry(13, 13, 13)],
			pick: new THREE.BoxGeometry(20, 20, 20)
		};
	const length = small ? SMALL_LENGTH : LARGE_LENGTH;
	const start = small ? 0 : CENTRE_GAP;
	const head = shape === 'arrow' ? (small ? 11 : 14) : small ? 7 : 10;
	return {
		visible: [
			line(start, length - head, LINE_RADIUS),
			(shape === 'arrow'
				? new THREE.ConeGeometry(head * 0.38, head, 12)
				: new THREE.BoxGeometry(head, head, head)
			).translate(0, length - head / 2, 0)
		],
		pick: line(start, length + 4, PICK_RADIUS)
	};
};

type HandleObject = {
	handle: ToolHandle;
	group: THREE.Group;
	direction: THREE.Vector3;
	material: THREE.MeshBasicMaterial;
	pick: THREE.Mesh;
};

const steepness = (direction: THREE.Vector3, sight: THREE.Vector3) => {
	const slope = direction.dot(sight);
	return 1 - slope * slope;
};

type Drag = {
	pointerId: number;
	handle: ToolHandle;
	transactionId: string;
	/** Amount dragged so far; undefined where the pointer cannot be measured. */
	read: (event: PointerEvent) => number | undefined;
	/** The last patch sent, to skip pointer moves that do not change it. */
	applied: string;
};

export type Gizmo = {
	/** Replaces the handles; one keeping its id stays hovered or dragged. */
	setHandles: (handles: ToolHandle[]) => void;
	/** Keeps the handles at a constant size on screen; call before rendering. */
	update: () => void;
	dispose: () => void;
};

let dragCount = 0;

export const createGizmo = ({
	scene,
	camera,
	canvas,
	onEdit,
	onInvalidate,
	onStatus
}: {
	scene: THREE.Scene;
	camera: THREE.PerspectiveCamera;
	canvas: HTMLCanvasElement;
	/** Edits of one drag share a transaction id. */
	onEdit: (patch: ShapePatch, transactionId: string) => void;
	onInvalidate?: () => void;
	/** Describes the drag in progress; undefined once it ends. */
	onStatus: (status?: string) => void;
}): Gizmo => {
	const root = new THREE.Group();
	scene.add(root);
	const parts = new Map<string, Parts>();
	const objects = new Map<string, HandleObject>();
	const pickMaterial = new THREE.MeshBasicMaterial();
	const raycaster = new THREE.Raycaster();
	const pointer = new THREE.Vector2();
	const forward = new THREE.Vector3();
	const offset = new THREE.Vector3();
	let hovered: string | undefined;
	let drag: Drag | undefined;

	const refresh = () => {
		const active = drag?.handle.id ?? hovered;
		for (const [id, { handle, material }] of objects)
			material.color.setHex(
				id === active
					? ACTIVE_COLOR
					: handle.axis === undefined
						? NEUTRAL_COLOR
						: AXIS_COLORS[handle.axis]
			);
		canvas.style.cursor = drag ? 'grabbing' : hovered ? 'grab' : '';
		onInvalidate?.();
	};

	const addObject = (handle: ToolHandle) => {
		const key = `${handle.shape}:${handle.small ? 'small' : 'large'}`;
		let geometry = parts.get(key);
		if (!geometry) {
			geometry = createParts(handle.shape, !!handle.small);
			parts.set(key, geometry);
		}
		// Drawn over the model so that handles inside a shape stay reachable.
		const material = new THREE.MeshBasicMaterial({
			transparent: true,
			depthTest: false,
			depthWrite: false
		});
		const group = new THREE.Group();
		for (const visible of geometry.visible) {
			const mesh = new THREE.Mesh(visible, material);
			mesh.renderOrder = RENDER_ORDER;
			group.add(mesh);
		}
		const pick = new THREE.Mesh(geometry.pick, pickMaterial);
		pick.visible = false;
		pick.userData.id = handle.id;
		group.add(pick);
		root.add(group);
		const object: HandleObject = {
			handle,
			group,
			direction: new THREE.Vector3(),
			material,
			pick
		};
		objects.set(handle.id, object);
		return object;
	};

	const update = () => {
		if (!objects.size) return;
		camera.getWorldDirection(forward);
		const pixel =
			(2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) /
			Math.max(canvas.clientHeight, 1);
		for (const { handle, group, direction } of objects.values()) {
			offset.subVectors(group.position, camera.position);
			group.scale.setScalar(Math.max(offset.dot(forward), 0.01) * pixel);
			group.visible =
				(handle.drag !== 'axis' && handle.drag !== 'stretch') ||
				steepness(direction, offset.normalize()) >= MIN_VISIBLE_STEEPNESS;
		}
	};

	const endDrag = () => {
		if (!drag) return;
		if (canvas.hasPointerCapture(drag.pointerId))
			canvas.releasePointerCapture(drag.pointerId);
		drag = undefined;
		onStatus(undefined);
		refresh();
	};

	const setHandles = (handles: ToolHandle[]) => {
		const stale = new Set(objects.keys());
		for (const handle of handles) {
			stale.delete(handle.id);
			const object = objects.get(handle.id) ?? addObject(handle);
			object.handle = handle;
			object.group.position.set(...handle.origin);
			object.direction.set(...handle.direction);
			object.group.quaternion.setFromUnitVectors(UP, object.direction);
		}
		for (const id of stale) {
			const object = objects.get(id);
			if (!object) continue;
			root.remove(object.group);
			object.material.dispose();
			objects.delete(id);
		}
		if (hovered && !objects.has(hovered)) hovered = undefined;
		// The dragged shape was deselected, hidden or removed.
		if (drag && !objects.has(drag.handle.id)) endDrag();
		refresh();
	};

	const aim = (event: PointerEvent) => {
		const rect = canvas.getBoundingClientRect();
		pointer.set(
			((event.clientX - rect.left) / rect.width) * 2 - 1,
			(-(event.clientY - rect.top) / rect.height) * 2 + 1
		);
		raycaster.setFromCamera(pointer, camera);
	};

	// Measures a drag from where the pointer is aimed now; undefined when the
	// handle cannot be dragged from this angle.
	const measure = (
		{ handle, group }: HandleObject,
		start: PointerEvent
	): Drag['read'] | undefined => {
		if (handle.drag === 'free')
			return event =>
				(event.clientX - start.clientX - (event.clientY - start.clientY)) /
				LARGE_LENGTH;

		const origin = new THREE.Vector3(...handle.origin);
		const direction = new THREE.Vector3(...handle.direction);

		if (handle.drag === 'turn') {
			const eye = new THREE.Vector3()
				.subVectors(camera.position, origin)
				.normalize();
			const facing = Math.abs(eye.dot(direction)) > MIN_RING_FACING;
			const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(
				facing ? direction : eye,
				origin
			);
			const point = () =>
				raycaster.ray.intersectPlane(plane, new THREE.Vector3())?.sub(origin);
			let previous = point();
			if (!previous) return undefined;
			if (!facing) {
				// An edge-on ring has no plane to follow the pointer on, so it turns
				// with the distance dragged across it instead.
				const first = previous;
				const tangent = new THREE.Vector3()
					.crossVectors(direction, eye)
					.normalize();
				const radius = RING_RADIUS * group.scale.x;
				return () => {
					const current = point();
					return current ? current.sub(first).dot(tangent) / radius : undefined;
				};
			}
			// Summed up in small turns so the ring can go around more than once.
			let angle = 0;
			return () => {
				const current = point();
				if (!current || !previous) return undefined;
				angle += Math.atan2(
					direction.dot(offset.crossVectors(previous, current)),
					previous.dot(current)
				);
				previous = current;
				return angle;
			};
		}

		// Distance along the handle of its point closest to the pointer.
		const along = () => {
			const { ray } = raycaster;
			const steep = steepness(direction, ray.direction);
			if (steep < MIN_STEEPNESS) return undefined;
			offset.subVectors(origin, ray.origin);
			return (
				(direction.dot(ray.direction) * ray.direction.dot(offset) -
					direction.dot(offset)) /
				steep
			);
		};
		const first = along();
		if (first === undefined) return undefined;
		const length = handle.drag === 'stretch' ? LARGE_LENGTH * group.scale.x : 1;
		return () => {
			const current = along();
			return current === undefined
				? undefined
				: THREE.MathUtils.clamp(
						(current - first) / length,
						-MAX_DRAG,
						MAX_DRAG
					);
		};
	};

	// The nearest handle under the pointer that can be dragged from here.
	const pickHandle = (event: PointerEvent) => {
		if (!objects.size) return undefined;
		aim(event);
		update();
		root.updateMatrixWorld(true);
		const hits = raycaster.intersectObjects(
			[...objects.values()]
				.filter(object => object.group.visible)
				.map(object => object.pick),
			false
		);
		for (const hit of hits) {
			const id: unknown = hit.object.userData.id;
			const object = typeof id === 'string' ? objects.get(id) : undefined;
			const read = object && measure(object, event);
			if (object && read) return { handle: object.handle, read };
		}
		return undefined;
	};

	const onPointerDown = (event: PointerEvent) => {
		if (drag) {
			// Further pointers would start moving the camera under the drag.
			event.stopImmediatePropagation();
			return;
		}
		if (event.button !== 0) return;
		const picked = pickHandle(event);
		if (!picked) return;
		// Keeps the press from the camera controls and shape picking.
		event.preventDefault();
		event.stopImmediatePropagation();
		canvas.setPointerCapture(event.pointerId);
		const { handle, read } = picked;
		drag = {
			pointerId: event.pointerId,
			handle,
			transactionId: `gizmo-${++dragCount}`,
			read,
			applied: JSON.stringify(handle.edit(0, false).patch)
		};
		hovered = handle.id;
		refresh();
		onStatus(handle.edit(0, event.shiftKey).label);
	};

	const onPointerMove = (event: PointerEvent) => {
		if (!drag) {
			// A pressed button is moving the camera.
			if (event.buttons) return;
			const id = pickHandle(event)?.handle.id;
			if (id === hovered) return;
			hovered = id;
			refresh();
			return;
		}
		if (event.pointerId !== drag.pointerId) return;
		event.stopImmediatePropagation();
		aim(event);
		const amount = drag.read(event);
		if (amount === undefined) return;
		const { patch, label } = drag.handle.edit(amount, event.shiftKey);
		onStatus(label);
		const applied = JSON.stringify(patch);
		if (applied === drag.applied) return;
		drag.applied = applied;
		onEdit(patch, drag.transactionId);
	};

	const onPointerUp = (event: PointerEvent) => {
		if (!drag || event.pointerId !== drag.pointerId) return;
		event.stopImmediatePropagation();
		// Only a mouse keeps hovering the handle after letting go.
		if (event.pointerType !== 'mouse') hovered = undefined;
		endDrag();
	};

	const onPointerLeave = () => {
		if (drag || !hovered) return;
		hovered = undefined;
		refresh();
	};

	// Capturing listeners run before the camera controls and shape picking,
	// which listen on the same canvas.
	canvas.addEventListener('pointerdown', onPointerDown, true);
	canvas.addEventListener('pointermove', onPointerMove, true);
	canvas.addEventListener('pointerup', onPointerUp, true);
	canvas.addEventListener('pointercancel', onPointerUp, true);
	canvas.addEventListener('pointerleave', onPointerLeave);

	return {
		setHandles,
		update,
		dispose: () => {
			endDrag();
			canvas.removeEventListener('pointerdown', onPointerDown, true);
			canvas.removeEventListener('pointermove', onPointerMove, true);
			canvas.removeEventListener('pointerup', onPointerUp, true);
			canvas.removeEventListener('pointercancel', onPointerUp, true);
			canvas.removeEventListener('pointerleave', onPointerLeave);
			canvas.style.cursor = '';
			scene.remove(root);
			for (const { visible, pick } of parts.values()) {
				for (const geometry of visible) geometry.dispose();
				pick.dispose();
			}
			for (const { material } of objects.values()) material.dispose();
			pickMaterial.dispose();
			objects.clear();
		}
	};
};
