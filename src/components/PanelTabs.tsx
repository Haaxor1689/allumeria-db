import { type ReactNode } from 'react';

import Button from './styled/Button';

type Tab = { name: string; component: ReactNode };

type Props<T extends string = string> = {
	value: T;
	onChange: (value: T) => void;
	tabs: Record<T, Tab>;
};

const PanelTabs = <T extends string>({ value, onChange, tabs }: Props<T>) => (
	<div className="flex flex-col">
		<div className="flex flex-row-reverse flex-wrap-reverse items-start justify-end pl-2 whitespace-nowrap">
			{(Object.entries(tabs) as [T, Tab][]).map(([id, tab], index) => (
				<div
					key={id}
					style={{ order: -index }}
					className={
						value === id ? 'relative -mt-1 overflow-hidden' : 'overflow-hidden'
					}
				>
					<Button
						variant="dark"
						active={value === id}
						onClick={() => onChange(id)}
						className={
							value === id ? '-mb-5 block pb-1.5' : '-mb-5 block pb-0.5'
						}
					>
						{tab.name}
					</Button>
				</div>
			))}
		</div>

		{tabs[value]?.component}
	</div>
);

export default PanelTabs;
