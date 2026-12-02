'use client';

import { useCallback } from 'react';

import Renderer from '#components/renderer/Renderer.tsx';
import { buildQuadGroups } from '#renderer/blockRenderer.ts';
import type { BuildGroupsOptions } from '#renderer/browser/utils.ts';
import { getModelVariants, type BlockModel } from '#utils/blockModel.ts';

type Props = { model: BlockModel };

const BlockModelRender = ({ model }: Props) => {
	const buildGroups = useCallback(
		({ loadTexture }: BuildGroupsOptions) =>
			buildQuadGroups(
				getModelVariants(model, index => model.textures?.[index]?.url ?? index),
				loadTexture
			),
		[model]
	);

	if (!model.cuboids?.length && !model.quads?.length)
		return (
			<div className="flex aspect-square w-full items-center justify-center ns-slot text-muted">
				No visible geometry
			</div>
		);

	return (
		<Renderer
			buildGroups={buildGroups}
			ariaLabel={`Interactive preview of ${model.id} block model`}
		/>
	);
};

export default BlockModelRender;
