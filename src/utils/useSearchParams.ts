'use client';

import { useSearchParams as useNextSearchParams } from 'next/navigation';
import type z from 'zod';

const replaceUrl = (searchParams: URLSearchParams) => {
	const query = searchParams.toString();
	const newUrl = `${window.location.pathname}${query ? `?${query}` : ''}`;
	window.history.replaceState(null, '', newUrl);
};

const useSearchParams = <T extends z.ZodObject<any>>(schema: T) => {
	const searchParams = useNextSearchParams();
	const parsedParams = schema.safeParse(
		Object.fromEntries(searchParams.entries())
	);

	const values: z.output<T> = parsedParams.success
		? parsedParams.data
		: schema.parse({});

	return {
		...values,
		set: (key: string, value?: string | number | boolean) => {
			const newSearchParams = new URLSearchParams(searchParams.toString());
			if (
				value === undefined ||
				value === schema.shape[key]?.def?.defaultValue
			) {
				newSearchParams.delete(key);
			} else {
				newSearchParams.set(key, value.toString());
			}
			replaceUrl(newSearchParams);
		},
		reset: () => {
			const newSearchParams = new URLSearchParams(searchParams.toString());
			Object.keys(schema.shape).forEach(key => {
				newSearchParams.delete(key);
			});
			replaceUrl(newSearchParams);
		}
	};
};

export default useSearchParams;
