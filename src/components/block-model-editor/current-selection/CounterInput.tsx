'use client';

import cn from 'classnames';
import { useId } from 'react';

import Button from '#components/styled/Button.tsx';
import Chevron from '#components/styled/Chevron.tsx';

const CounterInput = ({
	label,
	value = 0,
	min = 0,
	max = 2147483647,
	compact = false,
	onChange
}: {
	label: string;
	value?: number;
	min?: number;
	max?: number;
	compact?: boolean;
	onChange: (value: number) => void;
}) => {
	const id = useId();
	return (
		<>
			<label
				htmlFor={id}
				className={cn(
					'font-bold pixel-shadow',
					compact ? 'text-base wrap-anywhere' : 'text-lg'
				)}
			>
				{label}:
			</label>
			<div className="flex items-center gap-2">
				<Button
					variant="purple"
					aria-label={`Decrease ${label}`}
					disabled={value <= min}
					onClick={() => onChange(Math.max(min, value - 1))}
				>
					<Chevron direction="left" />
				</Button>
				<input
					key={value}
					id={id}
					type="number"
					required
					min={min}
					max={max}
					step={1}
					defaultValue={value}
					onBlur={event => {
						const input = event.currentTarget;
						if (input.reportValidity()) {
							if (input.valueAsNumber !== value) onChange(input.valueAsNumber);
						} else {
							input.value = String(value);
						}
					}}
					onKeyDown={event => {
						if (event.key === 'Enter') event.currentTarget.blur();
						if (event.key === 'Escape') {
							event.currentTarget.value = String(value);
							event.currentTarget.blur();
						}
					}}
					className="w-full grow basis-0 ns-input p-1 text-center text-lg font-bold pixel-shadow hover:ns-input-hover focus:ns-input-active"
				/>
				<Button
					variant="purple"
					aria-label={`Increase ${label}`}
					disabled={value >= max}
					onClick={() => onChange(Math.min(max, value + 1))}
				>
					<Chevron direction="right" />
				</Button>
			</div>
		</>
	);
};

export default CounterInput;
