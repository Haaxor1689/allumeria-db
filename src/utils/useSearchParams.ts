'use client';

import { useSyncExternalStore } from 'react';
import type z from 'zod';

const SEARCH_PARAMS_CHANGE_EVENT = 'allumeria:search-params-change';

const replaceUrl = (searchParams: URLSearchParams) => {
	const query = searchParams.toString();
	const newUrl = `${window.location.pathname}${query ? `?${query}` : ''}`;
	window.history.replaceState(null, '', newUrl);
	window.dispatchEvent(new Event(SEARCH_PARAMS_CHANGE_EVENT));
};

const subscribe = (onChange: () => void) => {
	window.addEventListener('popstate', onChange);
	window.addEventListener(SEARCH_PARAMS_CHANGE_EVENT, onChange);
	return () => {
		window.removeEventListener('popstate', onChange);
		window.removeEventListener(SEARCH_PARAMS_CHANGE_EVENT, onChange);
	};
};

const getSnapshot = () => window.location.search;
const getServerSnapshot = () => '';

const useSearchParams = <T extends z.ZodObject<any>>(schema: T) => {
	const search = useSyncExternalStore(
		subscribe,
		getSnapshot,
		getServerSnapshot
	);
	const searchParams = new URLSearchParams(search);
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
