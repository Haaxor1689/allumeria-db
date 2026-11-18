'use client';

import { useHotkey } from '@tanstack/react-hotkeys';
import { useSelector } from '@xstate/store-react';
import { useRef, useState } from 'react';

import Button from '#components/styled/Button.tsx';
import Dialog, { closeDialog } from '#components/styled/Dialog.tsx';

import { editorStore } from '../editorStore';
import { libraryStore } from '../libraryStore';

const ModelSaveDialog = () => {
	const modelId = useSelector(editorStore, s => s.context.model?.id ?? '');

	const [saved, setSaved] = useState(false);
	const saveButtonRef = useRef<HTMLButtonElement>(null);

	const save = () => {
		const model = editorStore.getSnapshot().context.model;
		if (!model) return;
		libraryStore.trigger.saveToLibrary({ model });
		setSaved(true);
		setTimeout(() => setSaved(false), 2000);
	};

	useHotkey('Control+S', () => saveButtonRef.current?.click(), {
		meta: { name: 'Save to library' },
		ignoreInputs: true,
		requireReset: true
	});

	return (
		<Dialog
			trigger={open => (
				<Button
					ref={saveButtonRef}
					size="icon"
					aria-label="Save to library"
					variant="positive"
					onClick={() => {
						if (saved) return;
						const inLibrary = libraryStore
							.getSnapshot()
							.context.models.some(model => model.id === modelId);
						if (inLibrary) open();
						else save();
					}}
				>
					<img
						src={`/assets/icons/menu_${saved ? 'save_check' : 'save'}.webp`}
						alt=""
						width={32}
						height={32}
						className="size-8 -scale-x-100"
					/>
				</Button>
			)}
			containerClassName="ns-dialog max-w-md"
			contentClassName="flex flex-col gap-4 p-4"
		>
			<h2 className="text-2xl font-bold pixel-shadow">
				Overwrite local model?
			</h2>
			<p>
				A model named &quot;{modelId}&quot; is already saved in this browser.
				Saving will replace it. This cannot be undone.
			</p>
			<div className="flex justify-end gap-2">
				<Button onClick={closeDialog}>Cancel</Button>
				<Button
					variant="red"
					onClick={e => {
						closeDialog(e);
						save();
					}}
				>
					Overwrite
				</Button>
			</div>
		</Dialog>
	);
};

export default ModelSaveDialog;
