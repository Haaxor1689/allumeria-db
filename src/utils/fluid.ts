import { type Fluid } from '#server/types.ts';
import { getTranslation } from '#utils/helpers.ts';
import { toDisplayName } from '#utils/index.ts';

export const getFluidName = (fluid: Fluid) =>
	getTranslation(`item.fluid.${fluid.id}`, toDisplayName(fluid.id));

export const getFluidDescription = (fluid: Fluid) => {
	const name = getFluidName(fluid);
	const details = [
		fluid.flowDelay !== undefined
			? `Flow delay: ${fluid.flowDelay} ticks.`
			: undefined,
		fluid.lightEmission
			? `Light emission: ${fluid.lightEmission.join(', ')}.`
			: undefined
	].filter(Boolean);

	return `${name} is a fluid in Allumeria.${details.length ? ` ${details.join(' ')}` : ''}`;
};
