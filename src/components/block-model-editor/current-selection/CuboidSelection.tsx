'use client';

import { useSelector } from '@xstate/store-react';
import { useState } from 'react';

import PanelTabs from '#components/PanelTabs.tsx';
import { getModelQuads, type BlockModelCuboid } from '#utils/blockModel.ts';

import { editorStore } from '../editorStore';
import CounterInput from './CounterInput';
import ToggleInput from './ToggleInput';
import UVControls from './UVControls';
import UVPreview from './UVPreview';
import { offsetFromDrag } from './uvPreviewMath';

const TextureIndices: NonNullable<BlockModelCuboid['textureIndices']> = [
	0, 0, 0, 0, 0, 0
];
const UVOffsets: NonNullable<BlockModelCuboid['uvOffsets']> = [
	[0, 0],
	[0, 0],
	[0, 0],
	[0, 0],
	[0, 0],
	[0, 0]
];

const Faces = [
	'Top (+Y)',
	'Bottom (-Y)',
	'Right (+X)',
	'Left (-X)',
	'Front (+Z)',
	'Back (-Z)'
] as const;

const CuboidSelection = ({ index }: { index: number }) => {
	const selected = useSelector(
		editorStore,
		s => s.context.model?.cuboids?.[index]
	);
	if (!selected) return null;

	const update = (patch: Partial<BlockModelCuboid>, transactionId?: string) =>
		editorStore.trigger.patchShape({
			kind: 'cuboids',
			index,
			patch,
			transactionId
		});

	const quads = getModelQuads({ cuboids: [selected] });

	const [currentFace, setCurrentFace] = useState<(typeof Faces)[number]>(
		Faces[0]
	);

	return (
		<>
			<div className="grid grid-cols-1 items-center gap-x-6 gap-y-2 pl-2 @[21rem]:grid-cols-[auto_1fr]">
				<CounterInput
					label="Flag"
					value={selected.flag}
					onChange={flag => update({ flag })}
				/>
			</div>
			<div className="col-span-2 flex flex-col gap-2">
				<p className="pl-2 text-lg font-bold pixel-shadow">Faces:</p>
				<PanelTabs
					value={currentFace}
					onChange={v => setCurrentFace(v)}
					tabs={
						Object.fromEntries(
							Faces.map(
								(face, faceIndex) =>
									[
										face,
										{
											name: face,
											component: (
												<UVControls
													key={face}
													preview={
														<UVPreview
															kind="offset"
															label={`UV offset ${face}: U ${(selected.uvOffsets ?? UVOffsets)[faceIndex]![0]}, V ${(selected.uvOffsets ?? UVOffsets)[faceIndex]![1]}`}
															textureIndex={
																(selected.textureIndices ?? TextureIndices)[
																	faceIndex
																]!
															}
															uvs={quads[faceIndex]!.uvs!}
															value={
																(selected.uvOffsets ?? UVOffsets)[faceIndex]!
															}
															move={(value, dx, dy, size, viewWidth) =>
																offsetFromDrag(
																	value,
																	faceIndex,
																	dx,
																	dy,
																	size,
																	viewWidth
																)
															}
															onChange={(next, transactionId) => {
																const uvOffsets: NonNullable<
																	BlockModelCuboid['uvOffsets']
																> = [...(selected.uvOffsets ?? UVOffsets)];
																uvOffsets[faceIndex] = next;
																update({ uvOffsets }, transactionId);
															}}
														/>
													}
												>
													<CounterInput
														label="Texture"
														compact
														value={
															(selected.textureIndices ?? TextureIndices)[
																faceIndex
															]
														}
														max={254}
														onChange={value => {
															const textureIndices: NonNullable<
																BlockModelCuboid['textureIndices']
															> = [
																...(selected.textureIndices ?? TextureIndices)
															];
															textureIndices[faceIndex] = value;
															update({ textureIndices });
														}}
													/>
													<CounterInput
														label="UV Offset X"
														compact
														min={-32768}
														max={32767}
														value={
															(selected.uvOffsets ?? UVOffsets)[faceIndex]![0]
														}
														onChange={value => {
															const uvOffsets: NonNullable<
																BlockModelCuboid['uvOffsets']
															> = [...(selected.uvOffsets ?? UVOffsets)];
															uvOffsets[faceIndex]![0] = value;
															update({ uvOffsets });
														}}
													/>
													<CounterInput
														label="UV Offset Y"
														compact
														min={-32768}
														max={32767}
														value={
															(selected.uvOffsets ?? UVOffsets)[faceIndex]![1]
														}
														onChange={value => {
															const uvOffsets: NonNullable<
																BlockModelCuboid['uvOffsets']
															> = [...(selected.uvOffsets ?? UVOffsets)];
															uvOffsets[faceIndex]![1] = value;
															update({ uvOffsets });
														}}
													/>
												</UVControls>
											)
										}
									] as const
							)
						) as never
					}
				/>
			</div>
			<div className="grid grid-cols-1 gap-2 @[22rem]:grid-cols-2">
				<ToggleInput
					label="Inverted"
					value={selected.inverted}
					onChange={inverted => update({ inverted })}
				/>
				<ToggleInput
					label="Use AO"
					value={selected.useAO ?? true}
					onChange={useAO => update({ useAO })}
				/>
				<ToggleInput
					label="Ignore paint"
					value={selected.ignorePaint}
					onChange={ignorePaint => update({ ignorePaint })}
				/>
				<ToggleInput
					label="No normals"
					value={selected.noNormals}
					onChange={noNormals => update({ noNormals })}
				/>
			</div>
		</>
	);
};

export default CuboidSelection;
