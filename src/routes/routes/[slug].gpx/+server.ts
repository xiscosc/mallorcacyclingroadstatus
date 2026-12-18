import { catalogTrack, loadCatalogGpx } from '$lib/famous-routes';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	const track = catalogTrack(params.slug);
	if (!track) error(404, 'Not found');
	const gpx = await loadCatalogGpx(track.id);
	return new Response(gpx, {
		headers: {
			'Content-Type': 'application/gpx+xml; charset=utf-8',
			'Content-Disposition': `attachment; filename="${track.id}.gpx"`,
			'Cache-Control': 'public, max-age=86400'
		}
	});
};
