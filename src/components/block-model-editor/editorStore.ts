import {
	createStore,
	type EventObject,
	type EventPayloadMap,
	type StoreExtension,
	type StoreSnapshot
} from '@xstate/store';
import { undoRedo } from '@xstate/store/undo';
import z from 'zod';

import {
	BlockModelSchema,
	getModelFlags,
	type BlockModel,
	type BlockModelQuad,
	type BlockModelCuboid,
	type BlockModelCollider,
	type BlockModelTexture
} from '#utils/blockModel.ts';
import { capitalize } from '#utils/index.ts';
import { persistExt } from '#utils/store.ts';

const ShapeKindSchema = z.enum(['quads', 'cuboids', 'colliders']);
export type ShapeKind = z.infer<typeof ShapeKindSchema>;

const EditorSectionSchema = z.enum([
	'quads',
	'cuboids',
	'colliders',
	'textures'
]);
export type EditorSection = z.infer<typeof EditorSectionSchema>;

const BottomPanelSchema = z.enum(['textures', 'code', 'json']);
export type BottomPanel = z.infer<typeof BottomPanelSchema>;

const ShapeSelectionSchema = z.object({
	kind: ShapeKindSchema,
	index: z.number()
});
export type ShapeSelection = z.infer<typeof ShapeSelectionSchema>;

export type ShapePatch =
	| { kind: 'quads'; index: number; patch: Partial<BlockModelQuad> }
	| { kind: 'cuboids'; index: number; patch: Partial<BlockModelCuboid> }
	| { kind: 'colliders'; index: number; patch: Partial<BlockModelCollider> };

const EditorStateSchema = z.object({
	model: BlockModelSchema.optional(),
	selected: ShapeSelectionSchema.optional(),
	flag: z.number().int().nonnegative().optional(),
	openSections: z.array(EditorSectionSchema).optional(),
	bottomPanel: BottomPanelSchema.optional()
});

export type EditorState = z.infer<typeof EditorStateSchema>;

export const isSectionOpen = (
	{ openSections }: EditorState,
	section: EditorSection
) => openSections?.includes(section) ?? false;

// The stored flag, or the model's lowest one when the model does not use it.
export const getActiveFlag = ({ model, flag }: EditorState) => {
	const flags = getModelFlags(model);
	return flag !== undefined && flags.includes(flag) ? flag : (flags[0] ?? 0);
};

// Flag of the selected quad or cuboid; colliders are not flagged.
const getSelectedFlag = ({ model, selected }: EditorState) => {
	if (!selected || selected.kind === 'colliders') return undefined;
	const shape = model?.[selected.kind]?.[selected.index];
	return shape ? (shape.flag ?? 0) : undefined;
};

// The active flag follows the selected shape so that it is always shown.
const followSelection = (context: EditorState): EditorState => {
	const flag = getSelectedFlag(context);
	return flag === undefined || flag === context.flag
		? context
		: { ...context, flag };
};

// Selecting a shape opens its side panel section so it is shown in the list.
const revealSelection = (context: EditorState): EditorState => {
	const kind = context.selected?.kind;
	return !kind || isSectionOpen(context, kind)
		? context
		: { ...context, openSections: [...(context.openSections ?? []), kind] };
};

// Edits sharing a transaction id are undone and redone as a single step.
type Transaction = { transactionId?: string };

type History = { past: unknown[]; future: unknown[] };

const hasHistory = <T extends object>(snapshot: T): snapshot is T & History =>
	'past' in snapshot &&
	Array.isArray(snapshot.past) &&
	'future' in snapshot &&
	Array.isArray(snapshot.future);

export const canUndo = (snapshot: StoreSnapshot<EditorState>) =>
	hasHistory(snapshot) && snapshot.past.length > 0;

export const canRedo = (snapshot: StoreSnapshot<EditorState>) =>
	hasHistory(snapshot) && snapshot.future.length > 0;

/**
 * History only makes sense for the model it was recorded on. When the model
 * changes without being recorded (a model is opened or closed, or saved state
 * arrives from storage or another tab), the history is dropped so undo can
 * never jump into a different editing session.
 */
const dropStaleHistory =
	<
		TEvents extends EventPayloadMap,
		TEmitted extends EventObject
	>(): StoreExtension<EditorState, TEvents, Record<never, never>, TEmitted> =>
	logic => ({
		...logic,
		transition: (snapshot, event) => {
			const result = logic.transition(snapshot, event);
			const [next, effects] = result;
			if (
				next.context.model === snapshot.context.model ||
				!hasHistory(snapshot) ||
				!hasHistory(next) ||
				next.past !== snapshot.past ||
				next.future !== snapshot.future
			)
				return result;
			const reset = { ...next, past: [], future: [] };
			return [reset, effects];
		}
	});

export const editorStore = createStore({
	context: {} as EditorState,
	on: {
		openModel: (_context, event: { model: BlockModel }) => {
			const { preview: _preview, ...model } = event.model;
			return { model };
		},
		closeModel: () => ({}),
		setModelId: (context, event: { id: string } & Transaction) =>
			context.model
				? { ...context, model: { ...context.model, id: event.id } }
				: context,
		selectShape: (context, event: { selection?: ShapeSelection }) =>
			revealSelection(
				followSelection({ ...context, selected: event.selection })
			),
		toggleSection: (context, event: { section: EditorSection }) => ({
			...context,
			openSections: isSectionOpen(context, event.section)
				? context.openSections?.filter(section => section !== event.section)
				: [...(context.openSections ?? []), event.section]
		}),
		setBottomPanel: (context, event: { panel: BottomPanel }) => ({
			...context,
			bottomPanel: event.panel
		}),
		setFlag: (context, event: { flag: number }) => {
			const selectedFlag = getSelectedFlag(context);
			return {
				...context,
				flag: event.flag,
				selected:
					selectedFlag === undefined || selectedFlag === event.flag
						? context.selected
						: undefined
			};
		},
		addShape: (context, event: { kind: ShapeKind }) => {
			if (!context.model) return context;
			const index = context.model[event.kind]?.length ?? 0;
			return followSelection({
				...context,
				model: addShape(context.model, event.kind),
				selected: { kind: event.kind, index }
			});
		},
		removeShape: (context, event: { selection: ShapeSelection }) => {
			if (!context.model) return context;
			const { selection } = event;
			const selected = context.selected;
			return {
				...context,
				model: removeShape(context.model, selection),
				selected:
					!selected || selected.kind !== selection.kind
						? selected
						: selected.index === selection.index
							? undefined
							: selected.index > selection.index
								? { ...selected, index: selected.index - 1 }
								: selected
			};
		},
		toggleShapeHidden: (context, event: { selection: ShapeSelection }) => {
			if (!context.model) return context;
			const { kind, index } = event.selection;
			const shape = context.model[kind]?.[index];
			if (!shape) return context;
			return {
				...context,
				model: patchShape(context.model, {
					kind,
					index,
					patch: { hidden: !shape.hidden }
				})
			};
		},
		patchShape: (context, event: ShapePatch & Transaction) =>
			context.model
				? followSelection({
						...context,
						model: patchShape(context.model, event)
					})
				: context,
		setTexture: (
			context,
			event: {
				index: number;
				texture: NonNullable<BlockModel['textures']>[number];
			}
		) => {
			if (!context.model) return context;
			const textures = [...(context.model.textures ?? [])];
			textures[event.index] = event.texture;
			return { ...context, model: { ...context.model, textures } };
		},
		setTextures: (
			context,
			event: { textures: { index: number; texture: BlockModelTexture }[] }
		) => {
			if (!context.model) return context;
			const textures = [...(context.model.textures ?? [])];
			for (const { index, texture } of event.textures)
				textures[index] = texture;
			return { ...context, model: { ...context.model, textures } };
		}
	}
})
	.with(
		undoRedo({
			strategy: 'snapshot',
			historyLimit: 500,
			getTransactionId: e =>
				'transactionId' in e ? e.transactionId : undefined,
			skipEvent: e =>
				[
					'selectShape',
					'setFlag',
					'toggleSection',
					'setBottomPanel',
					'openModel',
					'closeModel'
				].includes(e.type),
			restore: ({ current, next }) =>
				followSelection({
					...next,
					flag: current.flag,
					openSections: current.openSections,
					bottomPanel: current.bottomPanel
				})
		})
	)
	.with(persistExt('model-editor-state', EditorStateSchema))
	// Outside persist so that state loaded from storage is seen as well.
	.with(dropStaleHistory());

export const shapeKey = ({ kind, index }: ShapeSelection) => `${kind}:${index}`;
export const shapeLabel = ({ kind, index }: ShapeSelection) =>
	`${capitalize(kind).slice(0, -1)} ${index + 1}`;

const addShape = (model: BlockModel, kind: ShapeKind): BlockModel => {
	if (kind === 'quads') {
		const quad: BlockModelQuad = {
			vertices: [
				[0, 0, 8],
				[0, 16, 8],
				[16, 16, 8],
				[16, 0, 8]
			]
		};
		return { ...model, quads: [...(model.quads ?? []), quad] };
	}
	if (kind === 'cuboids')
		return {
			...model,
			cuboids: [...(model.cuboids ?? []), { from: [0, 0, 0], to: [16, 16, 16] }]
		};
	return {
		...model,
		colliders: [
			...(model.colliders ?? []),
			{ from: [0, 0, 0], to: [16, 16, 16], type: 'Solid' }
		]
	};
};

const removeShape = (
	model: BlockModel,
	{ kind, index }: ShapeSelection
): BlockModel => {
	if (kind === 'quads')
		return { ...model, quads: model.quads?.filter((_, i) => i !== index) };
	if (kind === 'cuboids')
		return {
			...model,
			cuboids: (model.cuboids ?? []).filter((_, i) => i !== index)
		};
	return {
		...model,
		colliders: model.colliders?.filter((_, i) => i !== index)
	};
};

const patchShape = (
	model: BlockModel,
	{ kind, index, patch }: ShapePatch
): BlockModel => {
	if (!model[kind]?.[index]) throw new Error(`${kind} ${index} not found`);
	if (kind === 'quads')
		return {
			...model,
			quads: model.quads?.map((quad, i) =>
				i === index ? { ...quad, ...patch } : quad
			)
		};
	if (kind === 'cuboids')
		return {
			...model,
			cuboids: (model.cuboids ?? []).map((cuboid, i) =>
				i === index ? { ...cuboid, ...patch } : cuboid
			)
		};
	return {
		...model,
		colliders: model.colliders?.map((collider, i) =>
			i === index ? { ...collider, ...patch } : collider
		)
	};
};
