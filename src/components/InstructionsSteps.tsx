import { type ReactNode } from 'react';

type Props = {
	children: { title: string; content: ReactNode }[];
};

const InstructionsSteps = ({ children }: Props) => (
	<ol className="flex max-w-3xl flex-col gap-3">
		{children.map((s, i) => (
			<li key={i} className="flex gap-5 p-2">
				<span className="flex size-12 items-center justify-center text-2xl font-bold pixel-shadow">
					{String(i + 1).padStart(2, '0')}
				</span>
				<div className="flex shrink flex-col gap-1">
					<h3 className="text-lg font-bold pixel-shadow">{s.title}</h3>
					<div className="text-base text-white/85">{s.content}</div>
				</div>
			</li>
		))}
	</ol>
);

export default InstructionsSteps;
