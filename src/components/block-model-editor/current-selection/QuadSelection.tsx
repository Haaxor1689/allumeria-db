'use client';

import { useSelector } from '@xstate/store-react';

import { type BlockModelQuad } from '#utils/blockModel.ts';

import { editorStore } from '../editorStore';
import CounterInput from './CounterInput';
import ToggleInput from './ToggleInput';
import UVControls from './UVControls';
import UVPreview from './UVPreview';
import { quadUVCornerFromDrag } from './uvPreviewMath';

const QuadUVs: NonNullable<BlockModelQuad['uvs']> = [0, 0, 16, 16];

const QuadSelection = ({ index }: { index: number }) => {
	const selected = useSelector(
		editorStore,
		s => s.context.model?.quads?.[index]
	);
	if (!selected) return null;
	const update = (patch: Partial<BlockModelQuad>, transactionId?: string) =>
		editorStore.trigger.patchShape({
			kind: 'quads',
			index,
			patch,
			transactionId
		});
	const uvs = selected.uvs ?? QuadUVs;
	return (
		<>
			<div className="grid grid-cols-1 items-center gap-x-6 gap-y-2 pl-2 @[21rem]:grid-cols-[auto_1fr]">
				<CounterInput
					label="Flag"
					value={selected.flag}
					onChange={flag => update({ flag })}
				/>
			</div>
			<p className="pl-2 text-lg font-bold pixel-shadow">UVs:</p>
			<UVControls
				preview={
					<UVPreview
						kind="corners"
						textureIndex={selected.textureIndex ?? 0}
						uvs={uvs}
						value={uvs}
						handles={[
							{
								label: `Quad UV0: U ${uvs[0]}, V ${uvs[1]}`,
								position: [uvs[0], uvs[1]],
								move: (value, dx, dy, size, viewWidth) =>
									quadUVCornerFromDrag(value, 0, dx, dy, size, viewWidth)
							},
							{
								label: `Quad UV1: U ${uvs[2]}, V ${uvs[3]}`,
								position: [uvs[2], uvs[3]],
								move: (value, dx, dy, size, viewWidth) =>
									quadUVCornerFromDrag(value, 1, dx, dy, size, viewWidth)
							}
						]}
						onChange={(next, transactionId) =>
							update({ uvs: next }, transactionId)
						}
					/>
				}
			>
				<CounterInput
					label="Texture"
					compact
					value={selected.textureIndex}
					max={254}
					onChange={textureIndex => update({ textureIndex })}
				/>
				{(['U0', 'V0', 'U1', 'V1'] as const).map((name, component) => (
					<CounterInput
						key={name}
						label={`UV ${name}`}
						compact
						value={uvs[component]}
						min={-32768}
						max={32767}
						onChange={value => {
							const next: NonNullable<BlockModelQuad['uvs']> = [...uvs];
							next[component] = value;
							update({ uvs: next });
						}}
					/>
				))}
			</UVControls>
			<div className="grid grid-cols-1 items-center gap-x-6 gap-y-2 pl-2 @[21rem]:grid-cols-[auto_1fr]">
				<CounterInput
					label="Normal"
					value={selected.normal}
					max={255}
					onChange={normal => update({ normal })}
				/>
			</div>
			<div className="grid grid-cols-1 gap-2 @[22rem]:grid-cols-2">
				<ToggleInput
					label="Use AO"
					value={selected.useAO}
					onChange={useAO => update({ useAO })}
				/>
				<ToggleInput
					label="Ignore paint"
					value={selected.ignorePaint}
					onChange={ignorePaint => update({ ignorePaint })}
				/>
			</div>
		</>
	);
};

export default QuadSelection;
