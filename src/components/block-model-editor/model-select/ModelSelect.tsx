'use client';

import { useState } from 'react';

import LocalModels from './LocalModels';
import ModelImport from './ModelImport';
import VanillaModels from './VanillaModels';

const ModelSelect = () => {
	const [filter, setFilter] = useState('');

	return (
		<>
			<div className="container mx-auto flex w-full max-w-294 flex-col gap-4">
				<h1 className="my-2 text-3xl font-bold pixel-shadow md:text-4xl">
					Block Model Editor
				</h1>
				<section className="flex flex-col gap-5 ns-card p-5 text-lg text-muted md:p-8">
					<p>
						Allumeria uses a custom block model format defined directly in the
						game code. This editor lets you inspect existing models, preview
						them with different textures, and create entirely new ones.
					</p>
					<p>
						Start by selecting a model from the list below. Custom models can be
						saved locally in your browser.
					</p>
					<p>
						Once you are done editing, you can copy the code that defines the
						model and use it in your mods.
					</p>
				</section>
			</div>

			<div className="container mx-auto flex w-full max-w-294 flex-col gap-4 md:flex-row">
				<input
					type="text"
					placeholder="Filter models..."
					value={filter}
					onChange={e => setFilter(e.target.value)}
					className="grow ns-input p-2 hover:ns-input-hover focus:ns-input-active"
				/>
				<ModelImport />
			</div>

			<section className="mx-auto grid w-full max-w-294 grid-cols-[repeat(auto-fit,minmax(200px,1fr))] flex-col content-center gap-5">
				<LocalModels filter={filter} />
				<VanillaModels filter={filter} />
			</section>
		</>
	);
};

export default ModelSelect;
