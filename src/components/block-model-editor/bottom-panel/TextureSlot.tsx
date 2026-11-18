'use client';

import { useSelector } from '@xstate/store-react';
import cn from 'classnames';
import { Upload } from 'lucide-react';
import { useRef, useState } from 'react';

import { editorStore } from '#components/block-model-editor/editorStore.ts';
import AlertMessage from '#components/styled/AlertMessage.tsx';
import ButtonCard from '#components/styled/ButtonCard.tsx';
import { getDefaultBlockModelTexture } from '#renderer/common/defaultTexture.ts';

const MAX_TEXTURE_SIZE = 256;

const TextureSlot = ({ index }: { index: number }) => {
	const fileRef = useRef<HTMLInputElement>(null);

	const [dragState, setDragState] = useState<'valid' | 'invalid'>();

	const [error, setError] = useState<string>();

	const texture =
		useSelector(editorStore, s => s.context.model?.textures?.[index]) ??
		getDefaultBlockModelTexture(index);

	const readFile = (file: File) => {
		if (!file.type.startsWith('image/')) return;

		const reader = new FileReader();
		reader.addEventListener('load', () => {
			if (typeof reader.result !== 'string') return;
			const url = reader.result;
			const image = new Image();
			image.addEventListener('load', () => {
				if (
					image.naturalWidth > MAX_TEXTURE_SIZE ||
					image.naturalHeight > MAX_TEXTURE_SIZE
				) {
					setError(
						`Maximum allowed texture size is ${MAX_TEXTURE_SIZE}×${MAX_TEXTURE_SIZE}.`
					);
					return;
				}
				setError(undefined);
				editorStore.trigger.setTexture({
					index,
					texture: { name: file.name, url }
				});
			});
			image.addEventListener('error', () => setError('Failed to load image.'));
			image.src = url;
		});
		reader.readAsDataURL(file);
	};

	return (
		<div
			onDragOver={e => {
				e.preventDefault();

				const isImageDrag =
					e.dataTransfer.items[0]?.kind === 'file' &&
					e.dataTransfer.items[0].type.startsWith('image/');

				e.dataTransfer.dropEffect = isImageDrag ? 'copy' : 'none';
				setDragState(isImageDrag ? 'valid' : 'invalid');
			}}
			onDragLeave={e => {
				if (!e.currentTarget.contains(e.relatedTarget as Node))
					setDragState(undefined);
			}}
			onDrop={e => {
				e.preventDefault();
				setDragState(undefined);
				const file = e.dataTransfer.items[0]?.getAsFile();
				if (file) readFile(file);
			}}
			className={cn(
				'relative grid grid-rows-[minmax(0,1fr)_auto] gap-2 ns-fade-option-entry/10 p-1 pb-0',
				dragState !== undefined && 'outline-2 -outline-offset-2 outline-dashed',
				dragState === 'valid' && 'outline-white/80',
				dragState === 'invalid' && 'outline-alert'
			)}
		>
			<img
				src={texture.url}
				alt={`Texture ${index}`}
				className="aspect-square h-full w-auto object-contain"
			/>

			{error ? (
				<AlertMessage
					onClose={() => setError(undefined)}
					className="min-w-45 contain-[inline-size]"
				>
					{error}
				</AlertMessage>
			) : (
				<div className="flex justify-between gap-1 contain-[inline-size]">
					<div className="flex shrink flex-col">
						<p className="truncate font-bold pixel-shadow">Texture {index}</p>
						<p className="truncate text-sm text-muted" title={texture.name}>
							{texture.name}
						</p>
					</div>

					<ButtonCard
						onClick={() => fileRef.current?.click()}
						className="-mr-1 flex items-center gap-2"
					>
						<Upload className="size-5.5" aria-label="Upload texture" />
					</ButtonCard>
				</div>
			)}

			<input
				ref={fileRef}
				type="file"
				accept="image/*"
				onChange={e => {
					const file = e.target.files?.[0];
					if (file) readFile(file);
					e.target.value = '';
				}}
				className="hidden"
			/>

			{dragState !== undefined && (
				<div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/60">
					<p
						className={cn(
							'font-bold pixel-shadow',
							dragState === 'invalid' && 'text-alert'
						)}
					>
						{dragState === 'valid'
							? 'Drop image here'
							: 'Unsupported file type'}
					</p>
				</div>
			)}
		</div>
	);
};

export default TextureSlot;
