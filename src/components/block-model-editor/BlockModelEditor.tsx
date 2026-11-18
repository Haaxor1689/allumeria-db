'use client';

import { useSelector } from '@xstate/store-react';

import SplitPanel from '#components/SplitPanel.tsx';
import { useHydrateStore } from '#utils/store.ts';

import BottomPanel from './bottom-panel/BottomPanel';
import CurrentSelection from './current-selection/CurrentSelection';
import { editorStore } from './editorStore';
import ModelHeader from './header/ModelHeader';
import { libraryStore } from './libraryStore';
import ModelScene from './model-scene/ModelScene';
import ModelSelect from './model-select/ModelSelect';
import SidePanel from './side-panel/SidePanel';

const BlockModelEditor = () => {
	const isEditing = useSelector(editorStore, s => !!s.context.model);

	useHydrateStore(editorStore);
	useHydrateStore(libraryStore);

	if (!isEditing) return <ModelSelect />;

	return (
		<div className="flex min-h-160 grow flex-col gap-1 ns-dialog p-1 contain-size">
			<ModelHeader />

			<SplitPanel
				name="block-model-split-1"
				className="grow basis-0"
				defaultValue={0.7}
				first={
					<SplitPanel
						name="block-model-split-2"
						vertical
						defaultValue={0.8}
						first={<ModelScene />}
						second={<BottomPanel />}
					/>
				}
				second={
					<SplitPanel
						name="block-model-split-3"
						vertical
						defaultValue={0.7}
						first={<SidePanel />}
						second={<CurrentSelection />}
					/>
				}
			/>
		</div>
	);
};

export default BlockModelEditor;
