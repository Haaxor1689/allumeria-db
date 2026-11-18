'use client';

import { useSelector } from '@xstate/store-react';

import { editorStore } from '#components/block-model-editor/editorStore.ts';
import Button from '#components/styled/Button.tsx';
import Dialog from '#components/styled/Dialog.tsx';
import ScrollArea from '#components/styled/ScrollArea.tsx';
import { getTextureIndices } from '#utils/blockModel.ts';

import PrefillBlockGrid from './PrefillBlockGrid';
import TextureSlot from './TextureSlot';

const TextureSlotList = () => {
	const textureIndices = useSelector(
		editorStore,
		s => getTextureIndices(s.context.model ?? { id: '' }),
		(prev, next) =>
			prev !== undefined &&
			prev.length === next.length &&
			prev.every((index, i) => index === next[i])
	);

	return (
		<ScrollArea
			offset={12}
			containerClassName="grow ns-slot"
			contentClassName="group flex h-full gap-1"
		>
			<div className="absolute top-0 right-0 z-10 hidden justify-end gap-1 opacity-50 group-hover:flex hover:opacity-100">
				<Dialog
					trigger={open => (
						<Button size="icon" variant="transparent" onClick={open}>
							<img
								src="/assets/icons/menu_help.webp"
								alt=""
								aria-hidden
								width={16}
								height={16}
								className="size-8"
							/>
						</Button>
					)}
					containerClassName="ns-dialog w-screen! p-2"
					contentClassName="gap-2 flex flex-col"
				>
					<h2 className="text-2xl font-bold text-dark-aqua pixel-shadow">
						How Texture Slots Work
					</h2>
					<p>
						Number of texture slots depend on what existing quads and cuboids
						define and the textures are not part of the model itself.
					</p>
					<p>
						Drag & drop or click the upload button to add textures (up to
						256×256) to preview them on the model in the editor.
					</p>
					<p>
						You can also use the "Fill from block" option to quickly populate
						texture slots with textures from existing blocks.
					</p>
				</Dialog>
				<Dialog
					trigger={open => (
						<Button
							size="icon"
							variant="purple"
							onClick={open}
							className="flex items-center justify-center gap-2"
						>
							<img
								src="/assets/icons/icon_plus.webp"
								alt=""
								aria-hidden
								className="size-5.5"
							/>
							Fill from block
						</Button>
					)}
					containerClassName="ns-dialog w-screen max-w-236"
					contentClassName="flex flex-col gap-3 p-3"
				>
					<PrefillBlockGrid textureIndices={textureIndices} />
				</Dialog>
			</div>

			{textureIndices.map(index => (
				<TextureSlot key={index} index={index} />
			))}
		</ScrollArea>
	);
};

export default TextureSlotList;
