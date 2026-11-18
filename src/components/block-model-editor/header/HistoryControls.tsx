'use client';

import { useHotkeys } from '@tanstack/react-hotkeys';
import { useSelector } from '@xstate/store-react';

import Button from '#components/styled/Button.tsx';

import { canRedo, canUndo, editorStore } from '../editorStore';

const HistoryControls = () => {
	const undoable = useSelector(editorStore, canUndo);
	const redoable = useSelector(editorStore, canRedo);

	useHotkeys(
		[
			{
				hotkey: 'Control+Z',
				callback: () => editorStore.trigger.undo(),
				options: { enabled: undoable, meta: { name: 'Undo' } }
			},
			{
				hotkey: 'Control+Shift+Z',
				callback: () => editorStore.trigger.redo(),
				options: { enabled: redoable, meta: { name: 'Redo' } }
			}
		],
		{ ignoreInputs: true, requireReset: true }
	);

	return (
		<>
			<Button
				size="icon"
				aria-label="Undo"
				disabled={!undoable}
				onClick={() => editorStore.trigger.undo()}
				className={!undoable ? 'grayscale' : ''}
			>
				<img
					src="/assets/icons/menu_back.webp"
					alt=""
					width={32}
					height={32}
					className="size-8"
				/>
			</Button>
			<Button
				size="icon"
				aria-label="Redo"
				disabled={!redoable}
				onClick={() => editorStore.trigger.redo()}
				className={!redoable ? 'grayscale' : ''}
			>
				<img
					src="/assets/icons/menu_back.webp"
					alt=""
					width={32}
					height={32}
					className="size-8 -scale-x-100"
				/>
			</Button>
		</>
	);
};

export default HistoryControls;
