'use client';

import { Select as SelectPrimitive } from '@base-ui/react/select';
import cn from 'classnames';
import { type ReactNode } from 'react';

import Chevron from '#components/styled/Chevron.tsx';

type Props<Value> = {
	label?: string;
	value?: Value | null;
	onChange?: (value: Value | null) => void;
	options: readonly Value[];
	getKey: (option: Value) => string;
	getLabel: (option: Value) => ReactNode;
	className?: string;
};

const Select = <Value,>({
	label,
	value,
	onChange,
	options,
	getKey,
	getLabel,
	className
}: Props<Value>) => (
	<SelectPrimitive.Root
		value={value !== null && value !== undefined ? getKey(value) : null}
		onValueChange={key =>
			onChange?.(
				key === null
					? null
					: (options.find(option => getKey(option) === key) ?? null)
			)
		}
		items={options.map(option => ({
			value: getKey(option),
			label: getLabel(option)
		}))}
	>
		<SelectPrimitive.Trigger
			aria-label={label}
			className={cn(
				'flex cursor-pointer items-center gap-1 ns-input p-2 text-left select-none hover:ns-input-hover focus:ns-input-active data-popup-open:ns-input-active',
				className
			)}
		>
			{label && <span className="text-muted">{label}:</span>}
			<SelectPrimitive.Value
				className="grow truncate"
				render={
					value !== null && value !== undefined ? (
						<span>{getLabel(value)}</span>
					) : undefined
				}
			/>
			<SelectPrimitive.Icon>
				<Chevron direction="down" className="w-4 text-sm" />
			</SelectPrimitive.Icon>
		</SelectPrimitive.Trigger>

		<SelectPrimitive.Portal>
			<SelectPrimitive.Positioner
				alignItemWithTrigger={false}
				side="bottom"
				align="start"
				sideOffset={4}
				collisionAvoidance={{ side: 'none', align: 'shift' }}
				className="z-1100 select-none"
			>
				<SelectPrimitive.Popup className="w-(--anchor-width) ns-borderless-btn-dark">
					<SelectPrimitive.ScrollUpArrow className="top-0 z-1 flex w-full justify-center">
						<Chevron direction="up" />
					</SelectPrimitive.ScrollUpArrow>
					<SelectPrimitive.List className="relative max-h-(--available-height) overflow-y-auto">
						{options.map(option => (
							<SelectPrimitive.Item
								key={getKey(option)}
								value={getKey(option)}
								className="cursor-pointer transparent-btn px-2 active:ns-btn-pressed data-highlighted:ns-btn-hover data-selected:ns-btn-active"
							>
								<SelectPrimitive.ItemText>
									{getLabel(option)}
								</SelectPrimitive.ItemText>
							</SelectPrimitive.Item>
						))}
					</SelectPrimitive.List>
					<SelectPrimitive.ScrollDownArrow className="bottom-0 z-1 flex w-full justify-center">
						<Chevron direction="down" />
					</SelectPrimitive.ScrollDownArrow>
				</SelectPrimitive.Popup>
			</SelectPrimitive.Positioner>
		</SelectPrimitive.Portal>
	</SelectPrimitive.Root>
);

export default Select;
