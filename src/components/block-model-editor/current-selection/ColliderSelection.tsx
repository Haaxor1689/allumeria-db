'use client';

import { useSelector } from '@xstate/store-react';

import Select from '#components/styled/Select.tsx';
import { ColliderTypes, type BlockModelCollider } from '#utils/blockModel.ts';

import { editorStore } from '../editorStore';

const ColliderSelection = ({ index }: { index: number }) => {
	const selected = useSelector(
		editorStore,
		s => s.context.model?.colliders?.[index]
	);
	if (!selected) return null;
	const update = (patch: Partial<BlockModelCollider>) =>
		editorStore.trigger.patchShape({ kind: 'colliders', index, patch });
	return (
		<div className="grid grid-cols-1 items-center gap-x-6 gap-y-2 pl-2 @[21rem]:grid-cols-[auto_1fr]">
			<p className="text-xl font-bold pixel-shadow">Collider type:</p>
			<Select
				value={selected.type}
				onChange={type => {
					if (type !== null) update({ type });
				}}
				getKey={v => v}
				getLabel={v => v}
				options={ColliderTypes}
			/>
		</div>
	);
};

export default ColliderSelection;
