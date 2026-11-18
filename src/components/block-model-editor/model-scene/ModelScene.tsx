'use client';

import { useHotkeys } from '@tanstack/react-hotkeys';
import { useSelector } from '@xstate/store-react';
import { Locate, Move3D, RotateCcw, Scale3D, Rotate3D } from 'lucide-react';
import {
	type ReactNode,
	useEffect,
	useEffectEvent,
	useRef,
	useState
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';

import AlertMessage from '#components/styled/AlertMessage.tsx';
import Button from '#components/styled/Button.tsx';
import { buildQuadGroups } from '#renderer/blockRenderer.ts';
import { createBrowserTextureLoader } from '#renderer/browser/textureLoader.ts';
import { isPersistentTexture } from '#renderer/common/defaultTexture.ts';
import {
	getCuboidMatrix,
	getModelFlags,
	getModelQuads,
	type Vec3
} from '#utils/blockModel.ts';
import { capitalize } from '#utils/index.ts';

import {
	editorStore,
	getActiveFlag,
	shapeKey,
	shapeLabel,
	type ShapeSelection
} from '../editorStore';
import { createGizmo, type Gizmo } from './gizmo';
import { getToolHandles, ShapeTools, type ShapeTool } from './shapeTools';

const ToolIcons: Record<ShapeTool, ReactNode> = {
	move: <Move3D />,
	resize: <Scale3D />,
	transform: <Rotate3D />
};

const IdentityMatrix = new THREE.Matrix4();

const isSelection = (value: unknown): value is ShapeSelection =>
	typeof value === 'object' &&
	value !== null &&
	'kind' in value &&
	['quads', 'cuboids', 'colliders'].includes(String(value.kind)) &&
	'index' in value &&
	typeof value.index === 'number' &&
	Number.isInteger(value.index);

const meshMaterials = (object: THREE.Mesh | THREE.LineSegments) =>
	Array.isArray(object.material) ? object.material : [object.material];

const dispose = (object: THREE.Object3D) => {
	const materials = new Set<THREE.Material>();
	object.traverse(child => {
		if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
			child.geometry.dispose();
			for (const material of meshMaterials(child)) materials.add(material);
		}
	});
	materials.forEach(material => material.dispose());
};

// Expand only the preview by 0.01 model units per face to avoid z-fighting.
const COLLIDER_VISUAL_PADDING = 0.01 / 16;

const box = (from: Vec3, to: Vec3) => {
	const size = to.map((value, i) => (value - from[i]!) / 16);
	const mesh = new THREE.Mesh(
		new THREE.BoxGeometry(
			Math.max(size[0]!, 0.001) + COLLIDER_VISUAL_PADDING * 2,
			Math.max(size[1]!, 0.001) + COLLIDER_VISUAL_PADDING * 2,
			Math.max(size[2]!, 0.001) + COLLIDER_VISUAL_PADDING * 2
		),
		new THREE.MeshBasicMaterial({
			color: 0xffaa44,
			transparent: true,
			opacity: 0.12,
			depthWrite: false,
			side: THREE.DoubleSide
		})
	);
	mesh.position.set(
		(from[0] + to[0]) / 32,
		(from[1] + to[1]) / 32,
		(from[2] + to[2]) / 32
	);
	const edges = new THREE.LineSegments(
		new THREE.EdgesGeometry(mesh.geometry),
		new THREE.LineBasicMaterial({ color: 0xffaa44 })
	);
	// Lines are hit within a whole block of the cursor by default, which would
	// catch nearly every click; the fill mesh already covers the same area.
	edges.raycast = () => {};
	mesh.add(edges);
	return mesh;
};

const HIGHLIGHT_COLOR = 0x3af2ff;
const HIGHLIGHT_LINE_WIDTH = 3;

// World-space segments along the outer edges of every mesh in the object,
// leaving out the diagonals between coplanar triangles.
const edgePositions = (object: THREE.Object3D) => {
	const positions: number[] = [];
	const vertex = new THREE.Vector3();
	object.updateMatrixWorld(true);
	object.traverse(child => {
		if (!(child instanceof THREE.Mesh)) return;
		const edges = new THREE.EdgesGeometry(child.geometry);
		const attribute = edges.getAttribute('position');
		if (attribute instanceof THREE.BufferAttribute)
			for (let i = 0; i < attribute.count; i++) {
				vertex
					.fromBufferAttribute(attribute, i)
					.applyMatrix4(child.matrixWorld);
				positions.push(vertex.x, vertex.y, vertex.z);
			}
		edges.dispose();
	});
	return positions;
};

type Runtime = {
	scene: THREE.Scene;
	shapes: THREE.Group;
	camera: THREE.PerspectiveCamera;
	orbit: OrbitControls;
	highlight: LineSegments2;
	gizmo: Gizmo;
	fit: () => void;
	invalidate: () => void;
	loadTexture: (name: string | number) => Promise<THREE.Texture>;
	refreshHighlight: (selection?: ShapeSelection) => void;
};

const ModelScene = () => {
	const containerRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const runtime = useRef<Runtime | null>(null);

	const model = useSelector(editorStore, s => s.context.model);

	const [error, setError] = useState<string | null>(null);
	const [ready, setReady] = useState(false);

	const selected = useSelector(editorStore, s => s.context.selected);
	const getSelected = useEffectEvent(() => selected);

	const flags = getModelFlags(model);
	const activeFlag = useSelector(editorStore, s => getActiveFlag(s.context));

	// The chosen tool is kept while a shape that does not offer it is selected.
	const tools = selected ? ShapeTools[selected.kind] : [];
	const [tool, setTool] = useState<ShapeTool>('move');
	const [toolStatus, setToolStatus] = useState<string>();
	const activeTool = tools.includes(tool) ? tool : tools[0];

	const selectedCuboid =
		selected?.kind === 'cuboids' ? model?.cuboids?.[selected.index] : undefined;
	const selectedMatrix = selectedCuboid && getCuboidMatrix(selectedCuboid);
	const hasTransform =
		!!selectedMatrix && !selectedMatrix.equals(IdentityMatrix);

	const cycleFlag = (direction: -1 | 1) => {
		const index =
			(flags.indexOf(activeFlag) + direction + flags.length) % flags.length;
		editorStore.trigger.setFlag({ flag: flags[index]! });
	};

	useHotkeys(
		[
			{
				hotkey: 'Delete',
				callback: () =>
					editorStore.trigger.removeShape({ selection: selected! }),
				options: {
					enabled: !!selected,
					meta: { name: 'Delete selected object' }
				}
			},
			{
				hotkey: 'M',
				callback: () => setTool('move'),
				options: {
					enabled: tools.includes('move'),
					meta: { name: 'Select move tool' }
				}
			},
			{
				hotkey: 'R',
				callback: () => setTool('resize'),
				options: {
					enabled: tools.includes('resize'),
					meta: { name: 'Select resize tool' }
				}
			},
			{
				hotkey: 'T',
				callback: () => setTool('transform'),
				options: {
					enabled: tools.includes('transform'),
					meta: { name: 'Select transform tool' }
				}
			},
			{
				hotkey: 'Q',
				callback: () => cycleFlag(-1),
				options: {
					enabled: flags.length > 1,
					meta: { name: 'Previous flag (looping)' }
				}
			},
			{
				hotkey: 'E',
				callback: () => cycleFlag(1),
				options: {
					enabled: flags.length > 1,
					meta: { name: 'Next flag (looping)' }
				}
			},
			{
				hotkey: 'Space',
				callback: () => runtime.current?.fit(),
				options: { meta: { name: 'Fit model to view' } }
			},
			{
				hotkey: 'Escape',
				callback: () =>
					editorStore.trigger.selectShape({ selection: undefined }),
				options: {
					enabled: !!selected,
					ignoreDefaultPrevented: true,
					meta: { name: 'Clear selection' }
				}
			}
		],
		{ ignoreInputs: true, requireReset: true }
	);

	useEffect(() => {
		const canvas = canvasRef.current;
		const container = containerRef.current;
		if (!canvas || !container) return;
		let renderer: THREE.WebGLRenderer;
		try {
			renderer = new THREE.WebGLRenderer({
				canvas,
				alpha: true,
				antialias: true
			});
		} catch (err) {
			// oxlint-disable-next-line react/set-state-in-effect -- Report WebGL initialization failures from the external renderer.
			setError(
				`3D editing is unavailable: ${err instanceof Error ? err.message : String(err)}`
			);
			return;
		}
		const scene = new THREE.Scene();
		const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 1000);
		camera.position.set(2.8, 2.2, -3);
		const orbit = new OrbitControls(camera, canvas);
		orbit.target.set(0.5, 0.5, 0.5);
		orbit.update();
		const browserLoadTexture = createBrowserTextureLoader();
		const textures = new Set<THREE.Texture>();
		let resourcesDisposed = false;
		const loadTexture: Runtime['loadTexture'] = async name => {
			const texture = await browserLoadTexture(name);
			if (!isPersistentTexture(texture)) {
				if (resourcesDisposed) texture.dispose();
				else textures.add(texture);
			}
			return texture;
		};
		const shapes = new THREE.Group();
		scene.add(shapes);
		// Ground grid centred on the block at [0, 1]³ (16×16 model units). Lines
		// are split into 1-block segments whose opacity halves per ring of block
		// squares away from the centre block, disappearing beyond the last ring.
		const GRID_RING_FADE = [1, 1 / 3, 1 / 9];
		const GRID_RINGS = GRID_RING_FADE.length;
		const makeGrid = (blockLines: boolean, color: number, opacity: number) => {
			const { r, g, b } = new THREE.Color(color);
			const positions: number[] = [];
			const colors: number[] = [];
			const ringOf = (square: number, along: number) =>
				Math.max(Math.abs(square), Math.abs(along));
			const addSegment = (
				across: number,
				from: number,
				alpha: number,
				axis: 'x' | 'z'
			) => {
				for (const along of [from, from + 1]) {
					positions.push(
						axis === 'x' ? along : across,
						0,
						axis === 'x' ? across : along
					);
					colors.push(r, g, b, alpha);
				}
			};
			const min = 1 - GRID_RINGS;
			const max = GRID_RINGS;
			for (let i = min * 16; i <= max * 16; i++) {
				const onBlockLine = i % 16 === 0;
				// Skip lines that belong to the other grid density.
				if (onBlockLine !== blockLines) continue;
				const across = i / 16;
				// Squares adjacent to this line across its axis.
				const rows = onBlockLine ? [across - 1, across] : [Math.floor(across)];
				for (let from = min; from < max; from++) {
					const ring = Math.min(...rows.map(row => ringOf(row, from)));
					const alpha = opacity * (GRID_RING_FADE[ring] ?? 0);
					if (alpha <= 0) continue;
					addSegment(across, from, alpha, 'x');
					addSegment(across, from, alpha, 'z');
				}
			}
			const geometry = new THREE.BufferGeometry();
			geometry.setAttribute(
				'position',
				new THREE.Float32BufferAttribute(positions, 3)
			);
			geometry.setAttribute(
				'color',
				new THREE.Float32BufferAttribute(colors, 4)
			);
			const material = new THREE.LineBasicMaterial({
				vertexColors: true,
				transparent: true
			});
			const grid = new THREE.LineSegments(geometry, material);
			scene.add(grid);
			return {
				dispose: () => {
					geometry.dispose();
					material.dispose();
				}
			};
		};
		// Fine grid: one cell per model unit (1/16 block), faint and transparent.
		const fineGrid = makeGrid(false, 0x404050, 0.25);
		// Coarse grid: a more visible line every 16 model units (one block).
		const blockGrid = makeGrid(true, 0x888888, 0.6);
		// Origin pivot axes, 4 model units long.
		const axes = new THREE.AxesHelper(4 / 16);
		scene.add(axes);
		// Transparent so it sorts after the model's transparent materials and is
		// drawn on top of them, including the edges hidden behind other shapes.
		const highlightMaterial = new LineMaterial({
			color: HIGHLIGHT_COLOR,
			linewidth: HIGHLIGHT_LINE_WIDTH,
			transparent: true,
			depthTest: false,
			depthWrite: false
		});
		const highlight = new LineSegments2(
			new LineSegmentsGeometry(),
			highlightMaterial
		);
		highlight.visible = false;
		highlight.renderOrder = 20;
		scene.add(highlight);
		let frame: number | undefined;
		let disposed = false;
		const invalidate = () => {
			if (disposed || frame !== undefined) return;
			frame = requestAnimationFrame(() => {
				frame = undefined;
				gizmo.update();
				renderer.render(scene, camera);
			});
		};
		const refreshHighlight = (selection?: ShapeSelection) => {
			const target = selection
				? shapes.children.find(
						child => child.userData.key === shapeKey(selection)
					)
				: undefined;
			const positions = target ? edgePositions(target) : [];
			highlight.visible = positions.length > 0;
			if (!target || !positions.length) return;
			// The instanced geometry cannot be resized in place.
			highlight.geometry.dispose();
			highlight.geometry = new LineSegmentsGeometry().setPositions(positions);
		};
		const fit = () => {
			const bounds = new THREE.Box3().setFromObject(shapes);
			if (bounds.isEmpty()) {
				bounds.min.set(0, 0, 0);
				bounds.max.set(1, 1, 1);
			}
			const center = bounds.getCenter(new THREE.Vector3());
			const distance =
				Math.max(bounds.getSize(new THREE.Vector3()).length(), 1) * 1.7;
			const direction = camera.position.clone().sub(orbit.target).normalize();
			orbit.target.copy(center);
			camera.position.copy(center).addScaledVector(direction, distance);
			orbit.update();
		};
		const gizmo = createGizmo({
			scene,
			camera,
			canvas,
			onEdit: (patch, transactionId) =>
				editorStore.trigger.patchShape({ ...patch, transactionId }),
			onInvalidate: invalidate,
			onStatus: setToolStatus
		});
		orbit.addEventListener('change', invalidate);
		runtime.current = {
			scene,
			shapes,
			camera,
			orbit,
			highlight,
			gizmo,
			fit,
			invalidate,
			loadTexture,
			refreshHighlight
		};
		const raycaster = new THREE.Raycaster();
		const pointer = new THREE.Vector2();
		let pointerStart = { x: 0, y: 0 };
		const pointerDown = (event: PointerEvent) => {
			pointerStart = { x: event.clientX, y: event.clientY };
		};
		const pointerUp = (event: PointerEvent) => {
			if (
				Math.hypot(
					event.clientX - pointerStart.x,
					event.clientY - pointerStart.y
				) > 4
			)
				return;
			const rect = canvas.getBoundingClientRect();
			pointer.set(
				((event.clientX - rect.left) / rect.width) * 2 - 1,
				(-(event.clientY - rect.top) / rect.height) * 2 + 1
			);
			raycaster.setFromCamera(pointer, camera);
			const hits = raycaster.intersectObjects(shapes.children, true);
			let collider: ShapeSelection | undefined;
			for (const hit of hits) {
				let object: THREE.Object3D | null = hit.object;
				while (object && !object.userData.selection) object = object.parent;
				const selection: unknown = object?.userData.selection;
				if (!isSelection(selection)) continue;
				if (selection.kind !== 'colliders') {
					editorStore.trigger.selectShape({ selection });
					return;
				}
				collider ??= selection;
			}
			// Colliders are see-through, so one is picked only where the click hits
			// no shape behind it. Clicking empty space clears the selection.
			editorStore.trigger.selectShape({ selection: collider });
		};
		canvas.addEventListener('pointerdown', pointerDown);
		canvas.addEventListener('pointerup', pointerUp);
		const resize = () => {
			const { clientWidth: width, clientHeight: height } = container;
			renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
			renderer.setSize(width, height, false);
			highlightMaterial.resolution.set(width, Math.max(height, 1));
			camera.aspect = width / Math.max(height, 1);
			camera.updateProjectionMatrix();
			invalidate();
		};
		const observer = new ResizeObserver(resize);
		observer.observe(container);
		resize();
		// oxlint-disable-next-line react/set-state-in-effect -- The scene effects can run only after WebGL initialization.
		setReady(true);
		return () => {
			disposed = true;
			if (frame !== undefined) cancelAnimationFrame(frame);
			observer.disconnect();
			canvas.removeEventListener('pointerdown', pointerDown);
			canvas.removeEventListener('pointerup', pointerUp);
			orbit.removeEventListener('change', invalidate);
			gizmo.dispose();
			orbit.dispose();
			dispose(shapes);
			resourcesDisposed = true;
			textures.forEach(texture => texture.dispose());
			textures.clear();
			fineGrid.dispose();
			blockGrid.dispose();
			axes.dispose();
			highlight.geometry.dispose();
			highlightMaterial.dispose();
			renderer.dispose();
			runtime.current = null;
		};
	}, []);

	const fitted = useRef(false);
	useEffect(() => {
		const api = runtime.current;
		if (!api || !ready) return;
		let cancelled = false;
		const staging = new THREE.Group();
		const build = async () => {
			const desired: {
				kind: ShapeSelection['kind'];
				index: number;
				selection: ShapeSelection;
				key: string;
				shape: object;
			}[] = [];
			for (const kind of ['cuboids', 'quads', 'colliders'] as const) {
				const items = model?.[kind] ?? [];
				for (let index = 0; index < items.length; index++) {
					const selection = { kind, index };
					const shape = items[index]!;
					if (!shape || shape.hidden) continue;
					if ('flag' in shape && (shape.flag ?? 0) !== activeFlag) continue;
					// Shapes with an omitted flag belong to flag zero.
					if (kind !== 'colliders' && !('flag' in shape) && activeFlag !== 0)
						continue;
					desired.push({
						kind,
						index,
						selection,
						key: shapeKey(selection),
						shape
					});
				}
			}

			const nextGroups = new Map<string, THREE.Object3D>();
			const existing = new Map(
				api.shapes.children.map(group => [group.userData.key, group])
			);
			const needsBuild: (typeof desired)[number][] = [];
			for (const item of desired) {
				const current = existing.get(item.key);
				if (
					current?.userData.source === item.shape &&
					(item.kind === 'colliders' ||
						current.userData.textureSource === model?.textures)
				) {
					nextGroups.set(item.key, current);
				} else {
					needsBuild.push(item);
				}
			}

			let nextIndex = 0;
			let buildFailed = false;
			let buildError: unknown;
			const buildNext = async () => {
				while (!cancelled && !buildFailed) {
					const item = needsBuild[nextIndex++];
					if (!item) return;
					const currentModel = model;
					if (!currentModel) return;
					const group = new THREE.Group();
					group.userData = {
						selection: item.selection,
						key: item.key,
						source: item.shape,
						textureSource: currentModel.textures
					};
					staging.add(group);
					try {
						if (item.kind === 'colliders') {
							const collider = currentModel.colliders![item.index]!;
							group.add(box(collider.from, collider.to));
						} else {
							const quads =
								item.kind === 'cuboids'
									? getModelQuads({
											cuboids: [currentModel.cuboids![item.index]!]
										})
									: getModelQuads({
											quads: [currentModel.quads![item.index]!]
										});
							if (
								quads.some(quad =>
									quad.vertices.some(vertex =>
										vertex.some(value => !Number.isFinite(value))
									)
								)
							)
								throw new Error(
									`${shapeLabel(item.selection)} has an invalid transform or coordinates.`
								);
							const [built] = await buildQuadGroups(
								[
									quads.map(quad => {
										const textureIndex = quad.textureIndex ?? 0;
										return {
											vertices: quad.vertices,
											uvs: quad.uvs,
											texture:
												currentModel.textures?.[textureIndex]?.url ??
												textureIndex,
											flag: quad.flag ?? 0,
											doubleSided: quad.doubleSided,
											uvOrigin: quad.uvOrigin
										};
									})
								],
								api.loadTexture
							);
							if (built) group.add(...built.children.slice());
						}
						nextGroups.set(item.key, group);
					} catch (err) {
						buildFailed = true;
						buildError = err;
					}
				}
			};
			await Promise.all(
				Array.from({ length: Math.min(4, needsBuild.length) }, buildNext)
			);
			if (cancelled || buildFailed) {
				dispose(staging);
				if (buildFailed && !cancelled) throw buildError;
				return;
			}

			const nextChildren = desired
				.map(item => nextGroups.get(item.key))
				.filter((group): group is THREE.Object3D => !!group);
			for (const child of api.shapes.children.slice()) {
				if (nextChildren.includes(child)) continue;
				api.shapes.remove(child);
				dispose(child);
			}
			api.shapes.clear();
			api.shapes.add(...nextChildren);
			staging.clear();
			api.refreshHighlight(getSelected());
			api.invalidate();
			setError(null);
			if (!fitted.current && api.shapes.children.length) {
				api.fit();
				fitted.current = true;
			}
		};
		void build().catch(err => {
			dispose(staging);
			if (!cancelled)
				setError(
					`Could not build model preview: ${err instanceof Error ? err.message : String(err)}`
				);
		});
		return () => {
			cancelled = true;
		};
	}, [model, activeFlag, ready]);

	useEffect(() => {
		const api = runtime.current;
		if (!api || !ready) return;
		api.refreshHighlight(selected);
		api.invalidate();
	}, [model, selected, ready]);

	useEffect(() => {
		const api = runtime.current;
		if (!api || !ready) return;
		api.gizmo.setHandles(getToolHandles(model, selected, activeTool));
	}, [model, selected, activeTool, ready]);

	return (
		<div ref={containerRef} className="relative ns-slot">
			<canvas
				ref={canvasRef}
				aria-label="Interactive block model editor"
				className="block h-full w-full touch-none"
			/>

			<div className="pointer-events-none absolute top-0 right-0 left-0 flex flex-col items-start gap-1">
				{tools.length > 0 && (
					<div className="flex flex-wrap items-center gap-2">
						{tools.map(t => (
							<Button
								key={t}
								size="icon"
								variant="purple"
								active={t === activeTool}
								onClick={() => setTool(t)}
								className="pointer-events-auto flex items-center gap-2"
							>
								{ToolIcons[t]}
								<span className="hidden pr-1 md:block">{capitalize(t)}</span>
							</Button>
						))}
						{selected?.kind === 'cuboids' && hasTransform && (
							<Button
								size="icon"
								variant="negative"
								aria-label="Reset transform"
								onClick={() =>
									editorStore.trigger.patchShape({
										kind: 'cuboids',
										index: selected.index,
										patch: { transform: undefined }
									})
								}
								className="pointer-events-auto flex items-center gap-2"
							>
								<RotateCcw />
								<span className="hidden pr-1 md:block">Reset transform</span>
							</Button>
						)}
						{toolStatus && (
							<p className="pl-1 text-xl font-bold pixel-shadow select-none">
								{toolStatus}
							</p>
						)}
					</div>
				)}
				{error && <AlertMessage>{error}</AlertMessage>}
			</div>

			{flags.length > 1 && (
				<div className="absolute bottom-0 left-0 flex flex-col gap-0.5">
					<p className="pl-1 font-bold select-none">Visible flag:</p>
					<div className="flex gap-2">
						{flags.map(f => (
							<Button
								key={f}
								variant="purple"
								active={f === activeFlag}
								onClick={() => editorStore.trigger.setFlag({ flag: f })}
								className="px-2!"
							>
								{f}
							</Button>
						))}
					</div>
				</div>
			)}

			<div className="absolute right-0 bottom-0 text-sm">
				<Button
					variant="purple"
					size="icon"
					onClick={() => runtime.current?.fit()}
				>
					<Locate className="size-7" />
				</Button>
			</div>
		</div>
	);
};

export default ModelScene;
