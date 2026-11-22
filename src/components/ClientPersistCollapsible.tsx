'use client';

import { createStore } from '@xstate/store';
import { useSelector } from '@xstate/store-react';
import { type ReactNode, useId } from 'react';
import z from 'zod';

import Button from '#components/styled/Button.tsx';
import { persistExt, useHydrateStore } from '#utils/store.ts';

const collapsedStore = createStore({
	context: {} as Record<string, boolean>,
	on: {
		toggleCollapsed: (context, event: { name: string }) => ({
			...context,
			[event.name]: !context[event.name]
		})
	}
}).with(persistExt('collapsed-sections', z.record(z.string(), z.boolean())));

type Props = {
	name: string;
	title: ReactNode;
	showLabel: string;
	hideLabel: string;
	children: ReactNode;
};

const ClientPersistCollapsible = ({
	name,
	title,
	showLabel,
	hideLabel,
	children
}: Props) => {
	useHydrateStore(collapsedStore);

	const collapsed = useSelector(collapsedStore, s => s.context[name] ?? false);

	const contentId = useId();

	const toggleCollapsed = () =>
		collapsedStore.trigger.toggleCollapsed({ name });

	return (
		<section className="flex flex-col gap-5 ns-card p-5 md:p-8">
			<div className="flex flex-wrap items-center justify-between gap-3">
				{title}
				<Button
					aria-expanded={!collapsed}
					aria-controls={contentId}
					onClick={toggleCollapsed}
				>
					{collapsed ? showLabel : hideLabel}
				</Button>
			</div>
			<div
				id={contentId}
				hidden={collapsed}
				className={collapsed ? 'hidden' : 'flex flex-col gap-5'}
			>
				{children}
			</div>
		</section>
	);
};

export default ClientPersistCollapsible;
