'use client';

import { useSelector } from '@xstate/store-react';
import { type ReactNode } from 'react';

import {
	editorStore,
	isSectionOpen,
	type EditorSection
} from '#components/block-model-editor/editorStore.ts';
import ButtonCard from '#components/styled/ButtonCard.tsx';
import Chevron from '#components/styled/Chevron.tsx';

type Props = {
	section: EditorSection;
	title: string;
	count: number;
	onAdd: () => void;
	children?: ReactNode;
};

const PanelSection = ({ section, title, count, onAdd, children }: Props) => {
	const open = useSelector(editorStore, s => isSectionOpen(s.context, section));
	return (
		<section className="flex flex-col gap-1">
			<div className="flex items-center justify-between">
				<button
					type="button"
					aria-expanded={open}
					onClick={() => editorStore.trigger.toggleSection({ section })}
					className="ns-fade-option-entry/60 flex shrink grow cursor-pointer items-center gap-2 text-left text-xl font-bold pixel-shadow hocus:ns-opacity-100"
				>
					<Chevron
						direction={open && count > 0 ? 'down' : 'right'}
						className="w-5.5"
					/>
					<span className="shrink grow truncate">
						{title} ({count})
					</span>
				</button>
				<ButtonCard aria-label={`Add ${title}`} onClick={onAdd}>
					<img
						src="/assets/icons/icon_plus.webp"
						alt=""
						aria-hidden
						className="size-5.5"
					/>
				</ButtonCard>
			</div>
			{open && children}
		</section>
	);
};

export default PanelSection;
