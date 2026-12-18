import { famousRoute, loadGeometry, routeName } from '$lib/famous-routes';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const escape = (s: string) =>
	s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A famous route as GPX 1.1, with heights. Geometry © OpenStreetMap contributors (ODbL). */
export const GET: RequestHandler = async ({ params }) => {
	const route = famousRoute(params.slug);
	const geometry = route && (await loadGeometry(route.slug));
	if (!route || !geometry) error(404, 'Not found');
	const name = escape(routeName(route));
	const points = geometry.coordinates
		.map(
			([lng, lat], i) =>
				`<trkpt lat="${lat}" lon="${lng}"><ele>${geometry.elevations[i]}</ele></trkpt>`
		)
		.join('');
	const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="mallorcacyclingroads.cc" xmlns="http://www.topografix.com/GPX/1/1">
<metadata><name>${name}</name><copyright author="OpenStreetMap contributors"><license>https://opendatacommons.org/licenses/odbl/</license></copyright></metadata>
<trk><name>${name}</name><trkseg>${points}</trkseg></trk>
</gpx>
`;
	return new Response(gpx, {
		headers: {
			'Content-Type': 'application/gpx+xml; charset=utf-8',
			'Content-Disposition': `attachment; filename="${route.slug}.gpx"`,
			'Cache-Control': 'public, max-age=86400'
		}
	});
};
