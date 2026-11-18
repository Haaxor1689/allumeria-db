'use client';

import { useSelector } from '@xstate/store-react';

import {
	editorStore,
	type ShapeKind
} from '#components/block-model-editor/editorStore.ts';
import { capitalize } from '#utils/index.ts';

import PanelSection from './PanelSection';
import { ColliderLayer, CuboidLayer, QuadLayer } from './ShapeLayer';

export const ShapeLayerList = ({ kind }: { kind: ShapeKind }) => {
	const shapesCount = useSelector(
		editorStore,
		s => (s.context.model?.[kind] ?? []).length
	);

	const LayerComponent =
		kind === 'quads'
			? QuadLayer
			: kind === 'cuboids'
				? CuboidLayer
				: ColliderLayer;

	return (
		<PanelSection
			section={kind}
			title={capitalize(kind)}
			count={shapesCount}
			onAdd={() => editorStore.trigger.addShape({ kind })}
		>
			{[...Array(shapesCount).keys()].map(index => (
				<LayerComponent key={index} index={index} />
			))}
		</PanelSection>
	);
};
