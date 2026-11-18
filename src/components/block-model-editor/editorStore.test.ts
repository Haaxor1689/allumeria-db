import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { BlockModelCuboid, BlockModelQuad } from '#utils/blockModel.ts';

const STORAGE_KEY = 'model-editor-state';

// The store keeps the localStorage it was created with, so every test has to
// share the same one.
const values = new Map<string, string>();
const storage = {
	getItem: (name: string) => values.get(name) ?? null,
	setItem: (name: string, value: string) => {
		values.set(name, value);
	},
	removeItem: (name: string) => values.delete(name)
};

// The store persists to localStorage and broadcasts to other tabs.
const withBrowserGlobals = async (run: () => Promise<void>) => {
	const previousStorage = Object.getOwnPropertyDescriptor(
		globalThis,
		'localStorage'
	);
	const previousChannel = globalThis.BroadcastChannel;
	Object.defineProperty(globalThis, 'localStorage', {
		configurable: true,
		value: storage
	});
	class TestChannel {
		postMessage() {}
	}
	Object.defineProperty(globalThis, 'BroadcastChannel', {
		configurable: true,
		value: TestChannel
	});
	try {
		await run();
	} finally {
		if (previousStorage)
			Object.defineProperty(globalThis, 'localStorage', previousStorage);
		else Reflect.deleteProperty(globalThis, 'localStorage');
		Object.defineProperty(globalThis, 'BroadcastChannel', {
			configurable: true,
			writable: true,
			value: previousChannel
		});
	}
};

void test('the active flag follows the selection and stays out of the history', async () => {
	await withBrowserGlobals(async () => {
		const { canUndo, editorStore, getActiveFlag } =
			await import('./editorStore.ts');
		const state = () => editorStore.getSnapshot().context;
		const flag = () => getActiveFlag(state());
		const flagged = { kind: 'cuboids', index: 1 } as const;
		const collider = { kind: 'colliders', index: 0 } as const;

		editorStore.trigger.openModel({
			model: {
				id: 'model',
				cuboids: [
					{ from: [0, 0, 0], to: [16, 8, 16] },
					{ from: [0, 8, 0], to: [16, 16, 16], flag: 2 }
				],
				colliders: [{ from: [0, 0, 0], to: [16, 16, 16], type: 'Solid' }]
			}
		});
		assert.equal(flag(), 0);

		// Selecting a shape shows its flag; colliders belong to every flag.
		editorStore.trigger.selectShape({ selection: flagged });
		assert.equal(flag(), 2);
		editorStore.trigger.selectShape({ selection: collider });
		assert.equal(flag(), 2);
		editorStore.trigger.setFlag({ flag: 0 });
		assert.equal(flag(), 0);
		assert.deepEqual(state().selected, collider);

		// Switching away from the selected shape's flag deselects it.
		editorStore.trigger.selectShape({ selection: flagged });
		editorStore.trigger.setFlag({ flag: 0 });
		assert.equal(state().selected, undefined);
		assert.equal(canUndo(editorStore.getSnapshot()), false);

		// Undo and redo leave the active flag alone...
		editorStore.trigger.setFlag({ flag: 2 });
		editorStore.trigger.setModelId({ id: 'renamed' });
		editorStore.trigger.setFlag({ flag: 0 });
		editorStore.trigger.undo();
		assert.equal(state().model?.id, 'model');
		assert.equal(flag(), 0);
		editorStore.trigger.setFlag({ flag: 2 });
		editorStore.trigger.redo();
		assert.equal(state().model?.id, 'renamed');
		assert.equal(flag(), 2);

		// ...unless they bring back the selection of a shape with another flag.
		editorStore.trigger.selectShape({ selection: flagged });
		editorStore.trigger.toggleShapeHidden({ selection: flagged });
		editorStore.trigger.setFlag({ flag: 0 });
		editorStore.trigger.undo();
		assert.deepEqual(state().selected, flagged);
		assert.equal(state().model?.cuboids?.[1]?.hidden, undefined);
		assert.equal(flag(), 2);

		// Moving the selected shape to another flag keeps showing it.
		editorStore.trigger.patchShape({ ...flagged, patch: { flag: 5 } });
		assert.equal(flag(), 5);

		// A flag the model does not use falls back to its lowest one.
		editorStore.trigger.removeShape({ selection: flagged });
		assert.equal(flag(), 0);
	});
});

void test('side panel sections open for the selection and stay out of the history', async () => {
	await withBrowserGlobals(async () => {
		const { rehydrateStore } = await import('@xstate/store/persist');
		const { canUndo, editorStore, isSectionOpen } =
			await import('./editorStore.ts');
		const state = () => editorStore.getSnapshot().context;
		const open = (section: Parameters<typeof isSectionOpen>[1]) =>
			isSectionOpen(state(), section);
		const collider = { kind: 'colliders', index: 0 } as const;
		const model = {
			id: 'model',
			cuboids: [{ from: [0, 0, 0], to: [16, 16, 16] }],
			colliders: [{ from: [0, 0, 0], to: [16, 16, 16], type: 'Solid' }]
		} satisfies Parameters<typeof editorStore.trigger.openModel>[0]['model'];

		// Nothing is written to storage before the store is hydrated.
		await rehydrateStore(editorStore);
		editorStore.trigger.openModel({ model });
		assert.equal(open('colliders'), false);

		// Toggling a section is not an edit.
		editorStore.trigger.toggleSection({ section: 'textures' });
		assert.equal(open('textures'), true);
		assert.equal(canUndo(editorStore.getSnapshot()), false);

		// Selecting a shape opens its section and leaves the others alone.
		editorStore.trigger.selectShape({ selection: collider });
		editorStore.trigger.selectShape({ selection: collider });
		assert.deepEqual(state().openSections, ['textures', 'colliders']);

		// The section of the selected shape can still be closed.
		editorStore.trigger.toggleSection({ section: 'colliders' });
		editorStore.trigger.selectShape({});
		assert.equal(open('colliders'), false);
		assert.equal(open('textures'), true);

		// Undo and redo leave the open sections alone.
		editorStore.trigger.selectShape({ selection: collider });
		editorStore.trigger.setModelId({ id: 'renamed' });
		editorStore.trigger.toggleSection({ section: 'colliders' });
		editorStore.trigger.undo();
		assert.equal(state().model?.id, 'model');
		assert.equal(open('colliders'), false);
		editorStore.trigger.toggleSection({ section: 'cuboids' });
		editorStore.trigger.redo();
		assert.equal(state().model?.id, 'renamed');
		assert.equal(open('cuboids'), true);

		// The open sections are stored with the rest of the editor state.
		const stored = values.get(STORAGE_KEY);
		assert.ok(stored);
		editorStore.trigger.openModel({ model });
		assert.equal(state().openSections, undefined);
		values.set(STORAGE_KEY, stored);
		await rehydrateStore(editorStore);
		assert.equal(state().model?.id, 'renamed');
		assert.deepEqual(state().openSections, ['textures', 'cuboids']);
	});
});

void test('bottom panel switching stays out of the history', async () => {
	await withBrowserGlobals(async () => {
		const { canUndo, editorStore } = await import('./editorStore.ts');
		const state = () => editorStore.getSnapshot().context;
		const model = { id: 'model' } satisfies Parameters<
			typeof editorStore.trigger.openModel
		>[0]['model'];

		editorStore.trigger.openModel({ model });
		editorStore.trigger.setBottomPanel({ panel: 'code' });
		assert.equal(state().bottomPanel, 'code');
		assert.equal(canUndo(editorStore.getSnapshot()), false);

		editorStore.trigger.setModelId({ id: 'renamed' });
		editorStore.trigger.setBottomPanel({ panel: 'json' });
		editorStore.trigger.undo();
		assert.equal(state().model?.id, 'model');
		assert.equal(state().bottomPanel, 'json');

		editorStore.trigger.setBottomPanel({ panel: 'textures' });
		editorStore.trigger.redo();
		assert.equal(state().model?.id, 'renamed');
		assert.equal(state().bottomPanel, 'textures');
	});
});

void test('transform matrix edits persist and undo one drag at a time', async () => {
	await withBrowserGlobals(async () => {
		const { rehydrateStore } = await import('@xstate/store/persist');
		const { editorStore } = await import('./editorStore.ts');
		const { getToolHandles } = await import('./model-scene/shapeTools.ts');
		const state = () => editorStore.getSnapshot().context;
		const selection = { kind: 'cuboids', index: 0 } as const;
		const model = {
			id: 'transform',
			cuboids: [{ from: [0, 0, 0], to: [16, 16, 16] }]
		} satisfies Parameters<typeof editorStore.trigger.openModel>[0]['model'];
		await rehydrateStore(editorStore);
		editorStore.trigger.openModel({ model });
		const translation = getToolHandles(model, selection, 'transform').find(
			handle => handle.id.endsWith(':translate:0')
		)!;
		for (const amount of [0.5, 1])
			editorStore.trigger.patchShape({
				...translation.edit(amount, false).patch,
				transactionId: 'translate'
			});
		const translated = state().model;
		assert.deepEqual(translated?.cuboids?.[0]?.transform?.[3], [1, 0, 0, 1]);
		const rotation = getToolHandles(translated, selection, 'transform').find(
			handle => handle.id.endsWith(':rotate:2')
		)!;
		editorStore.trigger.patchShape({
			...rotation.edit(Math.PI / 2, false).patch,
			transactionId: 'rotate'
		});
		const transformed = state().model;
		assert.notDeepEqual(transformed, translated);
		const original = model.cuboids[0];
		assert.ok(original);
		assert.deepEqual(transformed?.cuboids?.[0]?.from, original.from);
		assert.deepEqual(transformed?.cuboids?.[0]?.to, original.to);
		const stored = values.get(STORAGE_KEY);
		assert.ok(stored);

		editorStore.trigger.undo();
		assert.deepEqual(state().model, translated);
		editorStore.trigger.undo();
		assert.deepEqual(state().model, model);
		editorStore.trigger.redo();
		editorStore.trigger.redo();
		assert.deepEqual(state().model, transformed);

		editorStore.trigger.patchShape({
			...selection,
			patch: { transform: undefined }
		});
		assert.deepEqual(state().model?.cuboids?.[0], {
			...original,
			transform: undefined
		});
		editorStore.trigger.undo();
		assert.deepEqual(state().model, transformed);
		editorStore.trigger.redo();
		assert.equal(state().model?.cuboids?.[0]?.transform, undefined);
		await rehydrateStore(editorStore);
		assert.equal(state().model?.cuboids?.[0]?.transform, undefined);

		editorStore.trigger.openModel({ model });
		values.set(STORAGE_KEY, stored);
		await rehydrateStore(editorStore);
		assert.deepEqual(state().model, transformed);
	});
});

void test('selection attribute patches preserve geometry, persist and undo for all shape kinds', async () => {
	await withBrowserGlobals(async () => {
		const { rehydrateStore } = await import('@xstate/store/persist');
		const { BlockModelSchema } = await import('#utils/blockModel.ts');
		const { editorStore, getActiveFlag } = await import('./editorStore.ts');
		const state = () => editorStore.getSnapshot().context;
		const model = {
			id: 'attributes',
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
			cuboids: [{ from: [0, 0, 0], to: [16, 16, 16] }],
			colliders: [{ from: [0, 0, 0], to: [16, 16, 16], type: 'Solid' }]
		} satisfies Parameters<typeof editorStore.trigger.openModel>[0]['model'];
		const original = structuredClone(model);
		await rehydrateStore(editorStore);
		editorStore.trigger.openModel({ model });
		editorStore.trigger.selectShape({ selection: { kind: 'quads', index: 0 } });
		const quadPatch = {
			flag: 7,
			textureIndex: 254,
			normal: 255,
			uvs: [-32768, 0, 32767, 16],
			useAO: true,
			ignorePaint: true
		} satisfies Partial<BlockModelQuad>;
		editorStore.trigger.patchShape({
			kind: 'quads',
			index: 0,
			patch: quadPatch
		});
		const quadModel = state().model;
		assert.deepEqual(quadModel?.quads?.[0], {
			...model.quads[0],
			...quadPatch
		});
		assert.equal(getActiveFlag(state()), 7);

		editorStore.trigger.selectShape({
			selection: { kind: 'cuboids', index: 0 }
		});
		const cuboidPatch = {
			flag: 3,
			textureIndices: [0, 1, 2, 3, 4, 254],
			uvOffsets: [
				[-1, 2],
				[3, -4],
				[5, 6],
				[7, 8],
				[9, 10],
				[-2147483648, 2147483647]
			],
			inverted: true,
			useAO: false,
			ignorePaint: true,
			noNormals: true
		} satisfies Partial<BlockModelCuboid>;
		editorStore.trigger.patchShape({
			kind: 'cuboids',
			index: 0,
			patch: cuboidPatch
		});
		const cuboidModel = state().model;
		assert.deepEqual(cuboidModel?.cuboids?.[0], {
			...model.cuboids[0],
			...cuboidPatch
		});
		assert.equal(getActiveFlag(state()), 3);
		assert.equal(cuboidModel?.quads?.[0], quadModel?.quads?.[0]);

		editorStore.trigger.selectShape({
			selection: { kind: 'colliders', index: 0 }
		});
		editorStore.trigger.patchShape({
			kind: 'colliders',
			index: 0,
			patch: { type: 'ClimbableOffset' }
		});
		const edited = state().model;
		assert.deepEqual(edited?.colliders?.[0], {
			...model.colliders[0],
			type: 'ClimbableOffset'
		});
		assert.equal(edited?.cuboids?.[0], cuboidModel?.cuboids?.[0]);
		assert.equal(BlockModelSchema.safeParse(edited).success, true);
		assert.deepEqual(model, original);
		const stored = values.get(STORAGE_KEY);
		assert.ok(stored);

		for (const expected of [cuboidModel, quadModel, model]) {
			editorStore.trigger.undo();
			assert.deepEqual(state().model, expected);
		}
		for (const expected of [quadModel, cuboidModel, edited]) {
			editorStore.trigger.redo();
			assert.deepEqual(state().model, expected);
		}
		editorStore.trigger.openModel({ model });
		values.set(STORAGE_KEY, stored);
		await rehydrateStore(editorStore);
		assert.deepEqual(state().model, edited);
	});
});

void test('stored editor state validates versioned data before hydration', async () => {
	await withBrowserGlobals(async () => {
		const { rehydrateStore } = await import('@xstate/store/persist');
		const { editorStore } = await import('./editorStore.ts');
		const state = () => editorStore.getSnapshot().context;
		const model = {
			id: 'stored',
			cuboids: [{ from: [0, 0, 0], to: [16, 16, 16], flag: 2 }]
		};
		values.set(
			STORAGE_KEY,
			JSON.stringify({
				context: {
					model,
					selected: { kind: 'cuboids', index: 0 },
					flag: 0,
					openSections: ['textures', 'cuboids', 'textures']
				},
				version: 0
			})
		);
		await rehydrateStore(editorStore);
		assert.equal(state().flag, 2);
		assert.deepEqual(state().openSections, ['textures', 'cuboids']);

		values.set(
			STORAGE_KEY,
			JSON.stringify({
				context: { model: { id: 'versioned' }, flag: 1 },
				version: 0
			})
		);
		await rehydrateStore(editorStore);
		assert.equal(state().model?.id, 'versioned');
		assert.equal(state().flag, 1);

		const previousError = console.error;
		const errors: unknown[][] = [];
		console.error = (...args: unknown[]) => {
			errors.push(args);
		};
		try {
			for (const invalid of [
				'{',
				JSON.stringify({ model }),
				JSON.stringify({ context: { model } }),
				JSON.stringify({ context: { model }, version: null }),
				JSON.stringify({ context: { model }, version: '0' }),
				JSON.stringify({
					context: { selected: { kind: 'cuboids', index: -1 } },
					version: 0
				}),
				JSON.stringify({ context: { flag: 1.5 }, version: 0 }),
				JSON.stringify({ context: { openSections: ['unknown'] }, version: 0 }),
				JSON.stringify({
					context: { model: { id: 'bad', cuboids: [{ from: [0, 0, 0] }] } },
					version: 0
				})
			]) {
				const before = state();
				const errorCount = errors.length;
				values.set(STORAGE_KEY, invalid);
				await rehydrateStore(editorStore);
				assert.deepEqual(state(), before);
				assert.ok(errors.length > errorCount);
				assert.equal(
					errors.at(-1)?.[0],
					'Unable to persist block model editor state.'
				);
			}
		} finally {
			console.error = previousError;
		}
	});
});
