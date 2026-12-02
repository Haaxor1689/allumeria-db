import TooltipEntry from '#components/TooltipEntry.tsx';
import { type Fluid } from '#server/types.ts';
import { getFluidName } from '#utils/fluid.ts';

const FluidTooltip = ({ fluid }: { fluid: Fluid }) => (
	<div className="ns-dialog px-2 py-1 text-2xl">
		<p className="font-bold">{getFluidName(fluid)}</p>
		{fluid.flowDelay !== undefined && (
			<TooltipEntry>Flow delay: {fluid.flowDelay} ticks</TooltipEntry>
		)}
		{fluid.flowSteps !== undefined && (
			<TooltipEntry>Flow steps: {fluid.flowSteps}</TooltipEntry>
		)}
		{fluid.lightEmission && (
			<TooltipEntry icon="/custom/light.webp">
				Emits light:{' '}
				<div
					className="size-5 border border-white"
					style={{
						backgroundColor: `rgb(${fluid.lightEmission.map(value => value * 256).join(',')})`
					}}
				/>
			</TooltipEntry>
		)}
	</div>
);

export default FluidTooltip;
