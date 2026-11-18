'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

import Button from '#components/styled/Button.tsx';
import Chevron from '#components/styled/Chevron.tsx';
import { createBrowserTextureLoader } from '#renderer/browser/textureLoader.ts';
import {
	type BuildGroupsOptions,
	disposeGroup,
	fitCameraToObject
} from '#renderer/browser/utils.ts';

class WebGL {
	static #supported?: boolean;
	static #listeners = new Set<() => void>();

	// Googlebot's renderer (and some locked-down browsers) have no WebGL. Detect it
	// up front so the page degrades to a fallback instead of crashing into error.tsx.
	static isSupported = () => {
		if (WebGL.#supported !== undefined) return WebGL.#supported;
		let context: WebGLRenderingContext | WebGL2RenderingContext | null;
		try {
			const canvas = document.createElement('canvas');
			context = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
		} catch {
			WebGL.#supported = false;
			return WebGL.#supported;
		}

		WebGL.#supported = !!context;
		context?.getExtension('WEBGL_lose_context')?.loseContext();
		return WebGL.#supported;
	};

	static markUnavailable = () => {
		WebGL.#supported = false;
		for (const listener of WebGL.#listeners) listener();
	};

	static subscribe = (listener: () => void) => {
		WebGL.#listeners.add(listener);
		return () => {
			WebGL.#listeners.delete(listener);
		};
	};
}

type Props = {
	buildGroups: (options: BuildGroupsOptions) => Promise<THREE.Group[]>;
	ariaLabel?: string;
	className?: string;
};

const Renderer = ({
	buildGroups,
	ariaLabel = 'Interactive preview',
	className = 'relative aspect-square w-full ns-slot'
}: Props) => {
	const containerRef = useRef<HTMLDivElement | null>(null);
	const canvasRef = useRef<HTMLCanvasElement | null>(null);

	const [groups, setGroups] = useState<THREE.Group[]>([]);
	const [currentMesh, setCurrentMesh] = useState(0);
	const [showWireframe, setShowWireframe] = useState(false);

	const webglAvailable = useSyncExternalStore(
		WebGL.subscribe,
		WebGL.isSupported,
		() => true
	);

	const zoomRef = useRef(1);
	const rotationRootRef = useRef<THREE.Group | null>(null);
	const activeGroupRef = useRef<THREE.Group | null>(null);
	const fitGroupCameraRef = useRef<((group: THREE.Group) => void) | null>(null);

	useEffect(() => {
		if (!WebGL.isSupported()) return;

		let disposed = false;
		const loadTexture = createBrowserTextureLoader();
		zoomRef.current = 1;

		void buildGroups({ loadTexture }).then(nextGroups => {
			if (disposed) {
				for (const group of nextGroups) disposeGroup(group);
				return undefined;
			}

			const wireframeMaterial = new THREE.LineBasicMaterial({
				color: 0x3af2ff,
				transparent: true,
				opacity: 0.6,
				depthWrite: false,
				toneMapped: false
			});

			// Set initial wireframe visibility based on showWireframe
			for (const group of nextGroups)
				group.traverse(object => {
					if (!(object instanceof THREE.Mesh)) return;

					const wireframe = new THREE.LineSegments(
						new THREE.WireframeGeometry(object.geometry),
						wireframeMaterial
					);

					wireframe.renderOrder = 2;
					object.add(wireframe);
				});

			setGroups(nextGroups);
			setCurrentMesh(0);
			return undefined;
		});

		return () => {
			disposed = true;
		};
	}, [buildGroups]);

	// Update wireframe visibility for all groups when showWireframe changes
	useEffect(() => {
		for (const group of groups)
			group.traverse(object => {
				if (object instanceof THREE.LineSegments) {
					object.visible = showWireframe;
				}
			});
	}, [groups, showWireframe]);

	useEffect(() => {
		const disposeGroups = () => groups.forEach(group => disposeGroup(group));

		const canvas = canvasRef.current;
		const container = containerRef.current;
		if (!canvas || !container || groups.length === 0) return disposeGroups;

		// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
		const initialGroup = groups[0]!;
		const initBounds = new THREE.Box3().setFromObject(initialGroup);
		initialGroup.position.sub(initBounds.getCenter(new THREE.Vector3()));

		let renderer: THREE.WebGLRenderer;
		try {
			renderer = new THREE.WebGLRenderer({
				canvas,
				alpha: true,
				antialias: true,
				premultipliedAlpha: true
			});
		} catch {
			WebGL.markUnavailable();
			return disposeGroups;
		}
		renderer.setClearColor(0x000000, 0);
		renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

		const scene = new THREE.Scene();
		const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
		const controls = new OrbitControls(camera, canvas);
		controls.target.set(0, 0, 0);
		controls.minZoom = 0.6;
		controls.maxZoom = 4;
		controls.addEventListener('change', () => {
			zoomRef.current = camera.zoom;
		});

		const rotationRoot = new THREE.Group();
		rotationRoot.add(initialGroup);
		scene.add(rotationRoot);

		rotationRootRef.current = rotationRoot;
		activeGroupRef.current = initialGroup;

		fitGroupCameraRef.current = (group: THREE.Group) => {
			const width = container.clientWidth;
			const height = container.clientHeight;
			if (!width || !height) return;
			fitCameraToObject({ camera, object: group, aspect: width / height });
			controls.target.set(0, 0, 0);
			camera.zoom = zoomRef.current;
			camera.updateProjectionMatrix();
			controls.update();
		};

		const resize = () => {
			const width = container.clientWidth;
			const height = container.clientHeight;
			if (!width || !height) return;
			renderer.setSize(width, height, false);
			const group = activeGroupRef.current;
			if (!group) return;
			fitGroupCameraRef.current?.(group);
		};

		resize();
		const resizeObserver = new ResizeObserver(resize);
		resizeObserver.observe(container);

		let animationFrameId = 0;

		const render = () => {
			renderer.render(scene, camera);
			animationFrameId = window.requestAnimationFrame(render);
		};

		render();

		return () => {
			window.cancelAnimationFrame(animationFrameId);
			resizeObserver.disconnect();
			controls.dispose();
			const groupToRemove = activeGroupRef.current;
			if (groupToRemove) rotationRoot.remove(groupToRemove);
			scene.remove(rotationRoot);
			renderer.dispose();
			rotationRootRef.current = null;
			activeGroupRef.current = null;
			fitGroupCameraRef.current = null;
			disposeGroups();
		};
	}, [groups]);

	useEffect(() => {
		const rotationRoot = rotationRootRef.current;
		const prevGroup = activeGroupRef.current;
		const nextGroup = groups[currentMesh];

		if (!rotationRoot || !nextGroup || prevGroup === nextGroup) return;

		const initBounds = new THREE.Box3().setFromObject(nextGroup);
		nextGroup.position.sub(initBounds.getCenter(new THREE.Vector3()));

		if (prevGroup) rotationRoot.remove(prevGroup);
		rotationRoot.add(nextGroup);
		activeGroupRef.current = nextGroup;

		fitGroupCameraRef.current?.(nextGroup);
	}, [groups, currentMesh]);

	return (
		<div ref={containerRef} className={className}>
			{!webglAvailable && (
				<p className="flex h-full w-full items-center justify-center p-4 text-center text-muted">
					Interactive preview unavailable
				</p>
			)}
			{webglAvailable && (
				<div className="absolute -top-2 -right-2 z-10 md:top-0 md:right-0">
					<Button
						variant={showWireframe ? 'positive' : 'negative'}
						onClick={() => setShowWireframe(v => !v)}
					>
						Wireframe
					</Button>
				</div>
			)}
			{webglAvailable && groups.length > 1 && (
				<div className="absolute -bottom-2 left-1/2 z-10 flex -translate-x-1/2 items-center gap-4 text-white md:bottom-0">
					<Button
						variant="purple"
						onClick={() =>
							setCurrentMesh((currentMesh - 1 + groups.length) % groups.length)
						}
					>
						<Chevron direction="left" />
					</Button>
					<p className="text-xl font-bold select-none">
						Variant ${currentMesh + 1}
					</p>
					<Button
						variant="purple"
						onClick={() => setCurrentMesh((currentMesh + 1) % groups.length)}
					>
						<Chevron direction="right" />
					</Button>
				</div>
			)}
			{webglAvailable && (
				<canvas
					aria-label={ariaLabel}
					ref={canvasRef}
					className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
				/>
			)}
		</div>
	);
};

export default Renderer;
