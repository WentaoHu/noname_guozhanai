export const ratio = (value, count) => count ? value / count : null;

export function openingValue(row) {
	const { seats, ...shared } = row.opening;
	return JSON.stringify([shared, seats.map(({ strategy, ...seat }) => seat)]);
}
