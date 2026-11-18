'use client';

import { useSelector } from '@xstate/store-react';

import ScrollArea from '#components/styled/ScrollArea.tsx';

import { editorStore } from '../editorStore';
import ColliderSelection from './ColliderSelection';
import CuboidSelection from './CuboidSelection';
import QuadSelection from './QuadSelection';

const CurrentSelection = () => {
	const selected = useSelector(editorStore, s => s.context.selected);
	return (
		<div className="flex flex-col gap-2">
			<div className="ns-fade-option-entry/60 pl-2 text-xl font-bold grayscale pixel-shadow">
				Current selection
			</div>
			<ScrollArea
				offset={28}
				contentClassName="@container flex flex-col gap-2 p-1"
			>
				{selected?.kind === 'quads' ? (
					<QuadSelection
						key={`quads:${selected.index}`}
						index={selected.index}
					/>
				) : selected?.kind === 'cuboids' ? (
					<CuboidSelection
						key={`cuboids:${selected.index}`}
						index={selected.index}
					/>
				) : selected?.kind === 'colliders' ? (
					<ColliderSelection
						key={`colliders:${selected.index}`}
						index={selected.index}
					/>
				) : (
					<div className="flex flex-col items-center gap-6 p-6 text-lg opacity-50">
						<p className="text-center">No selection</p>
						<div className="hidden flex-wrap items-center justify-center gap-2 lg:flex">
							<p>Keyboard shortcuts</p>
							<kbd className="inline-flex items-baseline gap-2 px-2">
								<div className="ns-hotkey px-2 font-mono text-sm font-bold text-dark-aqua">
									Shift
								</div>
								+
								<div className="ns-hotkey px-2 font-mono text-sm font-bold text-dark-aqua">
									?
								</div>
							</kbd>
						</div>
					</div>
				)}
			</ScrollArea>
		</div>
	);
};

export default CurrentSelection;
