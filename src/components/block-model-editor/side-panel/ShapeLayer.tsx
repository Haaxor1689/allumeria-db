'use client';

import { useSelector } from '@xstate/store-react';
import cn from 'classnames';
import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';

import {
	editorStore,
	getActiveFlag,
	type ShapeKind
} from '#components/block-model-editor/editorStore.ts';
import ButtonCard from '#components/styled/ButtonCard.tsx';

const ShapeLayer = ({
	kind,
	label,
	index,
	flag,
	hidden,
	children
}: {
	kind: ShapeKind;
	label: string;
	index: number;
	flag?: number;
	hidden?: boolean;
	children: ReactNode;
}) => {
	const selection = { kind, index };
	const active = useSelector(
		editorStore,
		s =>
			s.context.selected?.kind === kind && s.context.selected?.index === index
	);
	const inActiveFlag = useSelector(
		editorStore,
		s => flag === undefined || flag === getActiveFlag(s.context)
	);
	const layerRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (active)
			layerRef.current?.scrollIntoView({
				block: 'nearest',
				behavior: 'smooth'
			});
	}, [active]);

	return (
		<div
			ref={layerRef}
			key={index}
			className={cn(
				'relative flex items-center gap-1',
				!inActiveFlag && 'grayscale-75 opacity-75',
				active
					? 'ns-card-pressed'
					: 'ns-fade-option-entry/10 not-has-[button[aria-label]:hover]:hocus-within:ns-opacity-50'
			)}
		>
			<div className="flex shrink grow flex-col">
				<div className="flex items-center">
					<button
						type="button"
						aria-label={`${hidden ? 'Show' : 'Hide'} ${label}`}
						aria-pressed={hidden}
						onClick={() => editorStore.trigger.toggleShapeHidden({ selection })}
						className={cn(
							'relative z-10 cursor-pointer p-1',
							hidden && 'text-muted'
						)}
					>
						{hidden ? (
							<img src="/custom/eye_off.png" alt="" className="size-4" />
						) : (
							<img src="/custom/eye.png" alt="" className="size-4" />
						)}
					</button>
					<button
						type="button"
						aria-pressed={active}
						onClick={() => editorStore.trigger.selectShape({ selection })}
						className="grow cursor-pointer truncate p-1 text-left font-bold whitespace-pre pixel-shadow after:absolute after:inset-0 after:content-['']"
					>
						{label}
					</button>
				</div>

				{children}
			</div>

			<ButtonCard
				variant="negative"
				aria-label={`Remove ${label}`}
				onClick={() => editorStore.trigger.removeShape({ selection })}
				className="relative z-10"
			>
				<img src="/assets/icons/icon_minus.webp" alt="" className="size-5.5" />
			</ButtonCard>
		</div>
	);
};

export const QuadLayer = ({ index }: { index: number }) => {
	const shape = useSelector(editorStore, s => s.context.model?.quads?.[index]);
	if (!shape) return null;
	const [a, b, c, d] = shape.vertices.map(v => v.join(', '));

	return (
		<ShapeLayer
			kind="quads"
			label={`[${a}] -> [${b}]\n[${c}] -> [${d}]`}
			index={index}
			flag={shape.flag ?? 0}
			hidden={shape.hidden}
		>
			<p className="pl-7 text-sm text-muted">Flag: {shape.flag ?? 0}</p>
			<p className="pl-7 text-sm text-muted">
				Texture: {shape.textureIndex ?? 0}
			</p>
		</ShapeLayer>
	);
};

export const CuboidLayer = ({ index }: { index: number }) => {
	const shape = useSelector(
		editorStore,
		s => s.context.model?.cuboids?.[index]
	);
	if (!shape) return null;

	return (
		<ShapeLayer
			kind="cuboids"
			label={`[${shape.from.join(', ')}] -> [${shape.to.join(', ')}]`}
			index={index}
			flag={shape.flag ?? 0}
			hidden={shape.hidden}
		>
			<p className="pl-7 text-sm text-muted">Flag: {shape.flag ?? 0}</p>
			<p className="pl-7 text-sm text-muted">
				Textures: {(shape.textureIndices ?? [0, 0, 0, 0, 0, 0]).join(', ')}
			</p>
		</ShapeLayer>
	);
};

export const ColliderLayer = ({ index }: { index: number }) => {
	const shape = useSelector(
		editorStore,
		s => s.context.model?.colliders?.[index]
	);
	if (!shape) return null;

	return (
		<ShapeLayer
			kind="colliders"
			label={`[${shape.from.join(', ')}] -> [${shape.to.join(', ')}]`}
			index={index}
			hidden={shape.hidden}
		>
			<p className="pl-7 text-sm text-muted">Type: {shape.type}</p>
		</ShapeLayer>
	);
};
