import { getLocale } from '$lib/paraglide/runtime';

const formatters = new Map<string, Intl.NumberFormat>();

/** A number in the page's locale with at most `digits` decimals (formatters are reused). */
function format(value: number, digits: number): string {
	const key = `${getLocale()}:${digits}`;
	let formatter = formatters.get(key);
	if (!formatter) {
		formatter = new Intl.NumberFormat(getLocale(), { maximumFractionDigits: digits });
		formatters.set(key, formatter);
	}
	return formatter.format(value);
}

/** Whole number, e.g. metres or km/h: "1,236". */
export const formatWhole = (value: number) => format(value, 0);

/** One decimal at most, e.g. km or mm of rain: "33.1". */
export const formatOneDecimal = (value: number) => format(value, 1);
