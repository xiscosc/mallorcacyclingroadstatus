/** Mallorca (incl. Cabrera) padded by ~100 km: loose on purpose, it only rejects places elsewhere. */
export const AREA = { west: 1.09, east: 4.68, south: 38.23, north: 40.87 };

export const inArea = ([lng, lat]: [number, number]) =>
	lng >= AREA.west && lng <= AREA.east && lat >= AREA.south && lat <= AREA.north;
