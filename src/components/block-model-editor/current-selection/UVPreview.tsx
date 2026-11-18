'use client';

import { useSelector } from '@xstate/store-react';
import { Move } from 'lucide-react';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

import { getDefaultBlockModelTexture } from '#renderer/common/defaultTexture.ts';

import { editorStore } from '../editorStore';
import { getUVPreviewFrame, getUVPreviewRect } from './uvPreviewMath';

let dragCount = 0;

type UVValue = [number, number] | [number, number, number, number];

type UVMove<T> = (
	value: T,
	dx: number,
	dy: number,
	size: number,
	viewWidth: number
) => T;

type UVHandle<T> = {
	label: string;
	position: [number, number];
	move: UVMove<T>;
};

type Props<T extends UVValue> = {
	textureIndex: number;
	uvs: [number, number, number, number];
	value: T;
	onChange: (value: T, transactionId: string) => void;
} & (
	| {
			kind: 'offset';
			label: string;
			move: UVMove<T>;
	  }
	| {
			kind: 'corners';
			handles: [UVHandle<T>, UVHandle<T>];
	  }
);

const UVPreview = <T extends UVValue>({
	textureIndex,
	uvs,
	value,
	onChange,
	...interaction
}: Props<T>) => {
	const texture = useSelector(
		editorStore,
		s => s.context.model?.textures?.[textureIndex]
	);
	const [loadedImage, setLoadedImage] = useState<{
		url: string;
		width: number;
		height: number;
	}>();
	const [imageError, setImageError] = useState<string>();
	const [dragFrame, setDragFrame] =
		useState<ReturnType<typeof getUVPreviewFrame>>();
	const drag = useRef<{
		pointerId: number;
		x: number;
		y: number;
		size: number;
		viewWidth: number;
		value: T;
		applied: T;
		move: UVMove<T>;
		transactionId: string;
	}>(undefined);
	const url = texture?.url ?? getDefaultBlockModelTexture(textureIndex).url;

	const width = loadedImage?.url === url ? loadedImage.width : 16;
	const height = loadedImage?.url === url ? loadedImage.height : 16;

	const rect = getUVPreviewRect(uvs);
	const frame = dragFrame ?? getUVPreviewFrame(width, height, rect);

	const ready = loadedImage?.url === url;

	const finishDrag = () => {
		drag.current = undefined;
		setDragFrame(undefined);
	};

	const handlers = (move: UVMove<T>, corner: boolean) => ({
		onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
			const amount = event.shiftKey ? 10 : 1;
			const directions: Record<string, [number, number]> = {
				ArrowLeft: [-amount, 0],
				ArrowRight: [amount, 0],
				ArrowUp: [0, -amount],
				ArrowDown: [0, amount]
			};
			const direction = directions[event.key];
			if (!direction) return;
			event.preventDefault();
			const next = move(value, direction[0], direction[1], 1, 1);
			if (next.some((component, index) => component !== value[index]))
				onChange(next, `uv-key:${++dragCount}`);
		},
		onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
			const size = corner
				? event.currentTarget.parentElement?.clientWidth
				: event.currentTarget.clientWidth;
			if (event.button !== 0 || !size) return;
			event.currentTarget.setPointerCapture(event.pointerId);
			setDragFrame(frame);
			drag.current = {
				pointerId: event.pointerId,
				x: event.clientX,
				y: event.clientY,
				size,
				viewWidth: frame.size,
				value,
				applied: value,
				move,
				transactionId: `uv-drag:${++dragCount}`
			};
		},
		onPointerMove: (event: PointerEvent<HTMLButtonElement>) => {
			const current = drag.current;
			if (!current || current.pointerId !== event.pointerId) return;
			const next = current.move(
				current.value,
				event.clientX - current.x,
				event.clientY - current.y,
				current.size,
				current.viewWidth
			);
			if (
				next.some((component, index) => component !== current.applied[index])
			) {
				current.applied = next;
				onChange(next, current.transactionId);
			}
		},
		onPointerUp: finishDrag,
		onPointerCancel: finishDrag,
		onLostPointerCapture: finishDrag
	});

	const image = (
		<>
			<img
				src={url}
				alt=""
				draggable={false}
				onLoad={event => {
					const image = event.currentTarget;
					setLoadedImage({
						url,
						width: image.naturalWidth,
						height: image.naturalHeight
					});
					setImageError(undefined);
				}}
				onError={() => setImageError(url)}
				className="hidden"
			/>
			<svg
				viewBox={`${frame.x} ${frame.y} ${frame.size} ${frame.size}`}
				aria-hidden
				className="pointer-events-none absolute inset-0 size-full"
			>
				<image href={url} x="0" y="0" width={width} height={height} />
				<rect
					{...rect}
					fill="white"
					fillOpacity="0.2"
					stroke="white"
					strokeWidth="1.5"
					strokeDasharray="4 2"
					vectorEffect="non-scaling-stroke"
				/>
			</svg>
		</>
	);

	return (
		<div className="flex flex-col gap-1">
			{/* Keep the preview square when the slot border changes on hover. */}
			{interaction.kind === 'offset' ? (
				<button
					type="button"
					aria-label={`${interaction.label}. Drag or use arrow keys to move`}
					aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
					title="Drag or use arrow keys to move the UV selection"
					disabled={!ready}
					{...handlers(interaction.move, false)}
					className="relative aspect-square w-full cursor-move touch-none overflow-hidden ns-slot border-t-8! focus:ns-slot-hover active:ns-slot-hover disabled:cursor-wait"
				>
					{image}
					<span
						style={{
							left: `${((rect.x + rect.width / 2 - frame.x) / frame.size) * 100}%`,
							top: `${((rect.y + rect.height / 2 - frame.y) / frame.size) * 100}%`
						}}
						className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded bg-black/70 p-1 text-white"
					>
						<Move className="size-4" />
					</span>
				</button>
			) : (
				<div className="relative aspect-square w-full overflow-hidden ns-slot border-t-8! focus-within:ns-slot-hover active:ns-slot-hover">
					{image}
					{interaction.handles.map((handle, index) => {
						const x = ((handle.position[0] - frame.x) / frame.size) * 100;
						const y = ((16 - handle.position[1] - frame.y) / frame.size) * 100;
						const coincident =
							interaction.handles[0].position[0] ===
								interaction.handles[1].position[0] &&
							interaction.handles[0].position[1] ===
								interaction.handles[1].position[1];
						const left = coincident
							? index === 0
								? `clamp(16px, calc(${x}% - 16px), calc(100% - 48px))`
								: `clamp(48px, calc(${x}% + 16px), calc(100% - 16px))`
							: `clamp(16px, ${x}%, calc(100% - 16px))`;
						return (
							<button
								key={index}
								type="button"
								aria-label={`${handle.label}. Drag or use arrow keys to move`}
								aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
								title={`Drag or use arrow keys to move UV${index}`}
								disabled={!ready}
								{...handlers(handle.move, true)}
								style={{ left, top: `clamp(16px, ${y}%, calc(100% - 16px))` }}
								className="absolute flex size-8 -translate-x-1/2 -translate-y-1/2 cursor-move touch-none items-center justify-center rounded bg-black/70 text-white focus-visible:outline-2 focus-visible:outline-white disabled:cursor-wait"
							>
								<Move className="size-4" aria-hidden />
								<span className="text-xs font-bold">{index}</span>
							</button>
						);
					})}
				</div>
			)}
			{imageError === url && (
				<p role="alert" className="text-sm text-alert">
					Failed to load texture preview.
				</p>
			)}
		</div>
	);
};

export default UVPreview;
