import { useState } from 'react';

import AlertMessage from '#components/styled/AlertMessage.tsx';
import Button from '#components/styled/Button.tsx';
import Dialog, { closeDialog } from '#components/styled/Dialog.tsx';
import { BlockModelSchema } from '#utils/blockModel.ts';
import { schemaParse } from '#utils/index.ts';

import { libraryStore } from '../libraryStore';

const ModelImport = () => {
	const [value, setValue] = useState('');
	const [error, setError] = useState('');

	return (
		<Dialog
			trigger={open => <Button onClick={open}>Import Model JSON</Button>}
			onOpenChange={open => {
				if (open) return;
				setValue('');
				setError('');
			}}
			containerClassName="ns-dialog max-w-md"
			contentClassName="flex flex-col gap-4 p-4"
		>
			<h2 className="text-2xl font-bold text-dark-aqua pixel-shadow">
				Import Model JSON
			</h2>
			<p className="text-muted">
				Paste the JSON representation of your model below to import it. You can
				find the JSON data at the bottom of the block model editor.
			</p>
			<textarea
				placeholder="Paste model JSON..."
				value={value}
				onChange={e => setValue(e.target.value)}
				className="w-full ns-input p-2 hover:ns-input-hover focus:ns-input-active"
				rows={10}
			/>
			{error && (
				<AlertMessage
					onClose={() => setError('')}
					className="whitespace-pre-line"
				>
					{error}
				</AlertMessage>
			)}
			<Button
				variant="positive"
				onClick={e => {
					const currentTarget = e.currentTarget;
					const parsed = schemaParse(BlockModelSchema, value);
					if (!parsed.ok) {
						setError(parsed.error);
						return;
					}
					const model = parsed.data;

					const inLibrary = libraryStore
						.getSnapshot()
						.context.models.some(m => m.id === model.id);
					if (inLibrary) {
						setError(
							`Model with ID "${model.id}" already exists in the library.`
						);
						return;
					}

					libraryStore.trigger.saveToLibrary({ model });
					closeDialog({ currentTarget });
				}}
				className="md:self-end"
			>
				Import
			</Button>
		</Dialog>
	);
};

export default ModelImport;
