'use client';

import {
	useFormatForDisplay,
	useHotkey,
	useHotkeyRegistrations
} from '@tanstack/react-hotkeys';
import { Fragment, useRef } from 'react';

import ButtonCard from '#components/styled/ButtonCard.tsx';
import Dialog from '#components/styled/Dialog.tsx';

const ShortcutList = () => {
	const format = useFormatForDisplay();
	const shortcuts = useHotkeyRegistrations().filter(s => s.options.meta?.name);

	return shortcuts.map(shortcut => (
		<div key={shortcut.id} className="flex items-center justify-between gap-8">
			<p className="text-lg text-muted">{shortcut.options.meta?.name}</p>
			<kbd className="flex items-center gap-2 justify-self-end select-none">
				{[
					format(shortcut.hotkey, {
						keyLabels: { Delete: 'Delete' },
						parts: true
					})
				]
					.flat()
					.map((part, i, arr) => (
						<Fragment key={i}>
							<div className="ns-hotkey px-2 font-mono font-bold text-dark-aqua">
								{part}
							</div>
							{i < arr.length - 1 && (
								<span className="text-lg text-muted">+</span>
							)}
						</Fragment>
					))}
			</kbd>
		</div>
	));
};

const ShortcutCheatSheet = () => {
	const buttonRef = useRef<HTMLButtonElement>(null);
	useHotkey('Shift+?', () => buttonRef.current?.click(), {
		requireReset: true,
		ignoreInputs: true
	});

	return (
		<Dialog
			trigger={open => (
				<ButtonCard
					ref={buttonRef}
					variant="transparent"
					onClick={open}
					className="self-start"
				>
					<img
						src="/assets/icons/menu_hotkeys.webp"
						alt="Keyboard Shortcuts"
						width={16}
						height={16}
						className="size-8"
					/>
				</ButtonCard>
			)}
			containerClassName="ns-dialog p-3"
			contentClassName="flex flex-col gap-2"
		>
			<h2 className="pb-2 text-3xl font-bold text-dark-aqua">
				Keyboard Shortcuts
			</h2>
			<ShortcutList />
		</Dialog>
	);
};

export default ShortcutCheatSheet;
