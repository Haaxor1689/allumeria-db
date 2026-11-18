'use client';

import { useHotkey } from '@tanstack/react-hotkeys';

import Button from '#components/styled/Button.tsx';

import { editorStore } from '../editorStore';
import HistoryControls from './HistoryControls';
import ModelSaveDialog from './ModelSaveDialog';
import NameInput from './NameInput';

const ModelHeader = () => {
	useHotkey('Control+Q', () => editorStore.trigger.closeModel(), {
		meta: { name: 'Close model' },
		ignoreInputs: true,
		requireReset: true
	});

	return (
		<div className="flex flex-wrap items-center gap-1">
			<NameInput />
			<HistoryControls />
			<ModelSaveDialog />
			<Button
				size="icon"
				aria-label="Close"
				variant="negative"
				onClick={() => editorStore.trigger.closeModel()}
				className="text-xl"
			>
				<img
					src="/assets/icons/menu_cancel.webp"
					alt=""
					width={32}
					height={32}
					className="size-8 -scale-x-100"
				/>
			</Button>
		</div>
	);
};

export default ModelHeader;
