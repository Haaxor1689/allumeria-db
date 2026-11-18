import { useSelector } from '@xstate/store-react';

import Button from '#components/styled/Button.tsx';
import Dialog, { closeDialog } from '#components/styled/Dialog.tsx';

import { editorStore } from '../editorStore';
import { libraryStore } from '../libraryStore';

type Props = { filter: string };

const LocalModels = ({ filter }: Props) => {
	const models = useSelector(libraryStore, s => s.context.models);

	const filteredModels = models.filter(model => model.id.includes(filter));
	return filteredModels.length > 0 ? (
		<>
			<h2 className="col-span-full text-center text-3xl font-bold pixel-shadow">
				Locally saved models
			</h2>

			<div className="col-span-full grid grid-cols-subgrid gap-3">
				{filteredModels.map((model, index) => (
					<div key={model.id} className="group relative">
						<button
							type="button"
							onClick={() => editorStore.trigger.openModel({ model })}
							className="flex w-full cursor-pointer flex-col items-center gap-1 ns-btn-pink p-2 transition-opacity active:ns-btn-pressed hocus:ns-btn-hover"
						>
							{model.preview ? (
								<img src={model.preview} alt="" width={96} height={96} />
							) : (
								<img src="/custom/eye_off.png" alt="" className="size-24 p-6" />
							)}
							<span className="text-center text-xl font-bold wrap-anywhere pixel-shadow">
								{model.id}
							</span>
						</button>
						<Dialog
							trigger={open => (
								<Button
									size="icon"
									aria-label={`Delete ${model.id}`}
									onClick={open}
									className="absolute top-2 right-2 hidden cursor-pointer ns-btn-negative group-focus-within:flex group-hover:flex active:ns-btn-pressed hocus:ns-btn-hover"
								>
									<img
										src="/assets/icons/icon_bin.webp"
										alt=""
										className="size-5.5"
									/>
								</Button>
							)}
							containerClassName="ns-dialog max-w-md"
							contentClassName="flex flex-col gap-4 p-4"
						>
							<h2 className="text-2xl font-bold pixel-shadow">
								Delete local model?
							</h2>
							<p>
								Delete &quot;{model.id}&quot; from this browser? This cannot be
								undone.
							</p>
							<div className="flex justify-end gap-2">
								<Button onClick={closeDialog}>Cancel</Button>
								<Button
									variant="red"
									onClick={e => {
										closeDialog(e);
										libraryStore.trigger.deleteFromLibrary({ index });
									}}
								>
									Delete
								</Button>
							</div>
						</Dialog>
					</div>
				))}
			</div>
		</>
	) : null;
};

export default LocalModels;
