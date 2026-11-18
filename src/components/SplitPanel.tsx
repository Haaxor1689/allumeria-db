'use client';

import { createStore } from '@xstate/store';
import { useSelector } from '@xstate/store-react';
import cls from 'classnames';
import {
	type CSSProperties,
	type KeyboardEvent,
	type PointerEvent,
	type ReactNode,
	useRef
} from 'react';
import z from 'zod';

import { persistExt, useHydrateStore } from '#utils/store.ts';

const splitStore = createStore({
	context: {} as Record<string, number>,
	on: {
		setSplit: (context, event: { name: string; value: number }) => ({
			...context,
			[event.name]: event.value
		})
	}
}).with(persistExt('split-panels', z.record(z.string(), z.number())));

const clamp = (v: number) => Math.min(1, Math.max(0, v));

const KEYBOARD_STEP = 0.05;

type Props = {
	name: string;
	vertical?: true;
	defaultValue?: number;
	first: ReactNode;
	second: ReactNode;
	className?: string;
};

const SplitPanel = ({
	name,
	vertical,
	defaultValue = 0.5,
	first,
	second,
	className
}: Props) => {
	useHydrateStore(splitStore);
	const value = useSelector(splitStore, s => s.context[name] ?? defaultValue);

	const containerRef = useRef<HTMLDivElement>(null);
	const handleRef = useRef<HTMLDivElement>(null);
	const dragRef = useRef<{
		rect: DOMRect;
		value: number;
		frame: number | null;
	}>(null);

	// Writes directly to the DOM so dragging doesn't re-render the panels.
	const applyValue = (v: number) => {
		containerRef.current?.style.setProperty('--split', String(v));
		handleRef.current?.setAttribute(
			'aria-valuenow',
			String(Math.round(v * 100))
		);
	};

	const commit = (v: number) =>
		splitStore.trigger.setSplit({ name, value: clamp(v) });

	const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
		if (e.button !== 0 || !containerRef.current) return;
		e.preventDefault();
		e.currentTarget.setPointerCapture(e.pointerId);
		dragRef.current = {
			rect: containerRef.current.getBoundingClientRect(),
			value,
			frame: null
		};
	};

	const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
		const drag = dragRef.current;
		if (!drag) return;
		const { rect } = drag;
		drag.value = clamp(
			vertical
				? (e.clientY - rect.top) / rect.height
				: (e.clientX - rect.left) / rect.width
		);
		drag.frame ??= requestAnimationFrame(() => {
			drag.frame = null;
			applyValue(drag.value);
		});
	};

	const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
		const drag = dragRef.current;
		if (!drag) return;
		dragRef.current = null;
		if (drag.frame !== null) cancelAnimationFrame(drag.frame);
		if (e.currentTarget.hasPointerCapture(e.pointerId))
			e.currentTarget.releasePointerCapture(e.pointerId);
		applyValue(drag.value);
		commit(drag.value);
	};

	const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
		e.preventDefault();
		if (vertical) {
			if (e.key === 'ArrowUp') commit(value - KEYBOARD_STEP);
			if (e.key === 'ArrowDown') commit(value + KEYBOARD_STEP);
		} else {
			if (e.key === 'ArrowLeft') commit(value - KEYBOARD_STEP);
			if (e.key === 'ArrowRight') commit(value + KEYBOARD_STEP);
		}
	};

	return (
		<div
			ref={containerRef}
			className={cls('flex', vertical && 'flex-col', className)}
			style={{ '--split': value } as CSSProperties}
		>
			<div
				className="grid basis-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)]"
				style={{ flexGrow: 'var(--split)' }}
			>
				{first}
			</div>
			<div
				ref={handleRef}
				// oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a focusable separator is an interactive widget, which <hr> can't be
				role="separator"
				aria-label="Resize panels"
				aria-orientation={vertical ? 'vertical' : 'horizontal'}
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={Math.round(value * 100)}
				tabIndex={0}
				onPointerDown={onPointerDown}
				onPointerMove={onPointerMove}
				onPointerUp={onPointerEnd}
				onPointerCancel={onPointerEnd}
				onKeyDown={onKeyDown}
				onDoubleClick={() => commit(defaultValue)}
				style={{ flexBasis: 8 }}
				className={cls(
					'touch-none bg-clip-content transition-colors select-none hover:bg-aqua focus-visible:bg-aqua focus-visible:outline-none active:bg-aqua',
					vertical ? 'cursor-row-resize py-0.5' : 'cursor-col-resize px-0.5'
				)}
			/>
			<div
				className="grid basis-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)]"
				style={{ flexGrow: 'calc(1 - var(--split))' }}
			>
				{second}
			</div>
		</div>
	);
};

export default SplitPanel;
