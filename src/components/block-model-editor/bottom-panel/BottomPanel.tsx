'use client';

import { useSelector } from '@xstate/store-react';

import PanelTabs from '#components/PanelTabs.tsx';
import RawData from '#components/RawData.tsx';

import { editorStore } from '../editorStore';
import CodeTab from './CodeTab';
import TextureSlotList from './TextureSlotList';

const RawModelData = () => {
	const model = useSelector(editorStore, s => s.context.model);
	if (!model) return null;
	return <RawData data={model} className="grow" />;
};

const BottomPanelTabs = {
	textures: { name: 'Textures', component: <TextureSlotList /> },
	code: { name: 'Code export', component: <CodeTab /> },
	json: { name: 'Raw model data', component: <RawModelData /> }
};

const BottomPanel = () => {
	const active = useSelector(
		editorStore,
		s => s.context.bottomPanel ?? 'textures'
	);
	return (
		<PanelTabs
			value={active}
			onChange={panel => editorStore.trigger.setBottomPanel({ panel })}
			tabs={BottomPanelTabs}
		/>
	);
};

export default BottomPanel;
