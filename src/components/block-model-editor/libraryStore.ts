import { createStore } from '@xstate/store';
import z from 'zod';

import { renderModelPreview } from '#renderer/browser/utils.ts';
import { type BlockModel, BlockModelSchema } from '#utils/blockModel.ts';
import { persistExt } from '#utils/store.ts';

const LibrarySchema = z.object({ models: z.array(BlockModelSchema) });

export const libraryStore = createStore({
	context: { models: [] as BlockModel[] },
	on: {
		saveToLibrary: (ctx, args: { model: BlockModel }, enqueue) => {
			enqueue.effect(async ({ send }) => {
				try {
					const preview = await renderModelPreview(args.model);
					if (!preview) return;
					const previewEvent = {
						type: 'setLibraryPreview',
						model: args.model,
						preview
					};
					send(previewEvent);
				} catch (err) {
					console.error('Unable to render the model preview.', err);
				}
			});

			const index = ctx.models.findIndex(model => model.id === args.model.id);
			if (index === -1) return { models: [...ctx.models, args.model] };
			return {
				models: ctx.models.flatMap((model, i) =>
					model.id !== args.model.id ? [model] : i === index ? [args.model] : []
				)
			};
		},
		setLibraryPreview: (ctx, args: { model: BlockModel; preview: string }) => ({
			models: ctx.models.map(model =>
				model === args.model ? { ...model, preview: args.preview } : model
			)
		}),
		deleteFromLibrary: (context, event: { index: number }) => ({
			models: context.models.filter((_, index) => index !== event.index)
		})
	}
}).with(persistExt('block-model-editor:library', LibrarySchema));
