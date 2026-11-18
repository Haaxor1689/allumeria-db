import * as THREE from 'three';

import { buildQuadGroups } from '#renderer/blockRenderer.ts';
import { createBrowserTextureLoader } from '#renderer/browser/textureLoader.ts';
import { isPersistentTexture } from '#renderer/common/defaultTexture.ts';
import { type BlockModel, getModelVariants } from '#utils/blockModel.ts';

export type BuildGroupsOptions = {
	loadTexture: (textureName: string | number) => Promise<THREE.Texture>;
};

type FitCameraOptions = {
	camera: THREE.OrthographicCamera;
	object: THREE.Object3D;
	aspect: number;
	padding?: number;
	pitch?: number;
	yaw?: number;
};

export const fitCameraToObject = ({
	camera,
	object,
	aspect,
	padding = 0.6,
	pitch = 25,
	yaw = 30
}: FitCameraOptions) => {
	const bounds = new THREE.Box3().setFromObject(object);
	const size = bounds.getSize(new THREE.Vector3());

	const maxDim = Math.max(size.x, size.y, size.z, 1);
	const paddedDim = maxDim * (1 + Math.max(-0.95, padding));
	const halfFrustumHeight = Math.max(0.01, paddedDim / 2);
	const halfFrustumWidth = Math.max(0.01, halfFrustumHeight * aspect);
	const distance = Math.max(paddedDim * 2, 5);
	const pitchRadians = THREE.MathUtils.degToRad(pitch);
	const yawRadians = THREE.MathUtils.degToRad(yaw);

	camera.left = -halfFrustumWidth;
	camera.right = halfFrustumWidth;
	camera.top = halfFrustumHeight;
	camera.bottom = -halfFrustumHeight;
	camera.near = 0.01;
	camera.far = Math.max(100, distance * 10);
	camera.position.set(
		Math.sin(yawRadians) * Math.cos(pitchRadians) * distance,
		Math.sin(pitchRadians) * distance,
		-Math.cos(yawRadians) * Math.cos(pitchRadians) * distance
	);
	camera.lookAt(0, 0, 0);
	camera.updateProjectionMatrix();
};

export const disposeGroup = (group: THREE.Group) => {
	const textures = new Set<THREE.Texture>();

	group.traverse(object => {
		if (object instanceof THREE.LineSegments) {
			object.geometry.dispose();
			if (Array.isArray(object.material)) {
				for (const material of object.material) material.dispose();
			} else {
				object.material.dispose();
			}
			return;
		}

		if (!(object instanceof THREE.Mesh)) return;
		object.geometry.dispose();
		if (Array.isArray(object.material)) {
			for (const material of object.material) {
				if (material.map) textures.add(material.map);
				material.dispose();
			}
			return;
		}
		if (object.material.map) textures.add(object.material.map);
		object.material.dispose();
	});

	for (const texture of textures)
		if (!isPersistentTexture(texture)) texture.dispose();
};

export const renderModelPreview = async (model: BlockModel) => {
	const [variant] = getModelVariants(
		model,
		index => model.textures?.[index]?.url ?? index
	);
	if (!variant?.length) return undefined;

	const [group] = await buildQuadGroups(
		[variant],
		createBrowserTextureLoader()
	);
	if (!group) return undefined;

	try {
		const canvas = document.createElement('canvas');
		const renderer = new THREE.WebGLRenderer({
			canvas,
			alpha: true,
			antialias: true,
			preserveDrawingBuffer: true
		});
		try {
			renderer.setSize(96, 96, false);
			renderer.setClearColor(0x000000, 0);

			group.position.sub(
				new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3())
			);
			const scene = new THREE.Scene();
			scene.add(group);
			const camera = new THREE.OrthographicCamera();
			fitCameraToObject({ camera, object: group, aspect: 1 });

			renderer.render(scene, camera);
			return canvas.toDataURL('image/webp', 0.9);
		} finally {
			renderer.forceContextLoss();
			renderer.dispose();
		}
	} finally {
		disposeGroup(group);
	}
};
