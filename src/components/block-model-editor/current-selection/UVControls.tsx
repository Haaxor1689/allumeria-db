import { type ReactNode } from 'react';

const UVControls = ({
	children,
	preview
}: {
	children: ReactNode;
	preview: ReactNode;
}) => (
	<div className="ns-fade-option-entry/10 p-2">
		<div className="grid items-start gap-3 @[30rem]:grid-cols-[13rem_minmax(0,1fr)]">
			<div className="grid grid-cols-1 items-center gap-x-6 gap-y-2 overflow-x-auto @[21rem]:grid-cols-[minmax(3rem,auto)_minmax(12.5rem,1fr)] @[30rem]:grid-cols-1">
				{children}
			</div>
			{preview}
		</div>
	</div>
);

export default UVControls;
