'use client';

import { useState } from 'react';

import { editorStore } from '#components/block-model-editor/editorStore.ts';
import RotatingSprite from '#components/RotatingSprite.tsx';
import Button from '#components/styled/Button.tsx';
import { closeDialog } from '#components/styled/Dialog.tsx';
import blocks from '#data/blocks.json';
import { getBlockVariants } from '#renderer/blockRenderer.ts';
import { type Block } from '#server/types.ts';
import { getBlockName } from '#utils/helpers.ts';

type PrefillProps = {
	textureIndices: number[];
};

const PrefillBlock = ({
	block,
	textureIndices
}: PrefillProps & { block: Block }) => {
	const name = getBlockName(block);
	return (
		<button
			type="button"
			title={name}
			aria-label={name}
			onClick={event => {
				closeDialog(event);
				editorStore.trigger.setTextures({
					textures: block.textures.map((t, i) => ({
						index: textureIndices[i]!,
						texture: { name: t, url: `/assets/blocks/${t}.webp` }
					}))
				});
			}}
			className="group relative flex size-26 cursor-pointer items-center justify-center ns-borderless-slot bg-cover hocus:ns-borderless-slot-hover"
		>
			<RotatingSprite
				src={getBlockVariants(block).map(
					(_, i) => `/previews/blocks/${block.id}${i === 0 ? '' : `_${i}`}.webp`
				)}
				alt={() => name}
				loading="lazy"
				fetchPriority="low"
				fallback="/previews/blocks/missing.webp"
				className="size-24 group-hocus:-translate-y-1"
			/>
			{block.hidden && (
				<img
					src="/custom/eye_off.png"
					alt="Hidden"
					className="absolute top-2 right-2 size-6"
				/>
			)}
		</button>
	);
};

const PrefillBlockGrid = ({ textureIndices }: PrefillProps) => {
	const [filter, setFilter] = useState('');
	const [matchTextureCount, setMatchTextureCount] = useState(true);

	const matching = blocks.filter(
		block =>
			(filter === '' || block.id.includes(filter)) &&
			(!matchTextureCount || block.textures.length === textureIndices.length)
	);

	return (
		<>
			<h3 className="text-3xl font-bold text-dark-aqua pixel-shadow">
				Select a block to pick textures from:
			</h3>
			<div className="flex gap-2">
				<input
					type="text"
					placeholder="Filter blocks..."
					value={filter}
					onChange={e => setFilter(e.target.value)}
					className="grow ns-input p-2 hover:ns-input-hover focus:ns-input-active"
				/>
				<Button
					variant={matchTextureCount ? 'positive' : 'negative'}
					aria-pressed={matchTextureCount}
					onClick={() => setMatchTextureCount(!matchTextureCount)}
				>
					{matchTextureCount ? 'Match Texture Count' : 'Ignore Texture Count'}
				</Button>
			</div>
			<div className="grid grid-cols-[repeat(auto-fill,--spacing(26))] justify-center gap-2">
				{matching.length === 0 ? (
					<p className="col-span-full p-8 text-center text-lg text-muted">
						No blocks match the current filter and texture count criteria
					</p>
				) : (
					matching.map(block => (
						<PrefillBlock
							key={block.id}
							block={block}
							textureIndices={textureIndices}
						/>
					))
				)}
			</div>
		</>
	);
};

export default PrefillBlockGrid;
