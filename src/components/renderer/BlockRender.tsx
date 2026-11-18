'use client';

import { useCallback } from 'react';

import { buildBlockGroup } from '#renderer/blockRenderer.ts';
import type { BuildGroupsOptions } from '#renderer/browser/utils.ts';
import { type Block } from '#server/types.ts';

import Renderer from './Renderer';

type Props = { block: Block };

const BlockRender = ({ block }: Props) => {
	const buildGroups = useCallback(
		({ loadTexture }: BuildGroupsOptions) =>
			buildBlockGroup(block, loadTexture),
		[block]
	);

	return (
		<Renderer buildGroups={buildGroups} ariaLabel="Interactive block preview" />
	);
};

export default BlockRender;
