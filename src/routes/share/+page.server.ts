// Shared routes open the landing page at its own path, so they stand out in analytics.
// Actions too: the Komoot check posts `?/komoot` relative to the current URL.
export { load, actions } from '../+page.server';
