import Img from '#components/Img.tsx';
import { blockModelsExt } from '#utils/blockModel.ts';

import { editorStore } from '../editorStore';

type Props = { filter: string };

const VanillaModels = ({ filter }: Props) => (
	<>
		<h2 className="col-span-full text-center text-3xl font-bold pixel-shadow">
			Select an existing model
		</h2>

		<div className="col-span-full grid grid-cols-subgrid gap-3">
			{blockModelsExt
				.filter(model => model.id.includes(filter))
				.map(model => (
					<button
						key={model.id}
						type="button"
						onClick={() => editorStore.trigger.openModel({ model })}
						className="flex cursor-pointer flex-col items-center gap-1 ns-btn-purple p-2 transition-opacity active:ns-btn-pressed hocus:ns-btn-hover"
					>
						<Img
							src={`/previews/models/${model.id}.webp`}
							fallback="/previews/blocks/missing.webp"
							alt=""
							loading="lazy"
						/>
						<span className="text-center text-xl font-bold wrap-anywhere pixel-shadow">
							{model.id}
						</span>
					</button>
				))}
		</div>
	</>
);

export default VanillaModels;
