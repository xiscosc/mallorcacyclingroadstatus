# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

SvelteKit web app (`mallorcacyclingroads.cc`) that surfaces live road closures on Mallorca's road-cycling network. Users can upload a GPX or paste a Komoot tour URL to see whether their ride intersects an active incident. Deployed as a single Cloudflare Worker (web + cron) with R2 for incident snapshots.

## Commands

Package manager is **Bun** (`bun.lock`, `.npmrc` enforces `engine-strict=true`).

- `bun install` — install dependencies
- `bun run dev` — start `vite dev` (uses `platformProxy` to expose R2/vars/secrets via `event.platform`, sharing Miniflare state with `wrangler dev`). `remoteBindings: false` keeps it fully local so it runs without `wrangler login` — Workers AI is therefore unavailable in dev, which is fine since only the cron uses it. To see data locally, seed the local bucket: `bunx wrangler r2 object put mallorca-cycling-incidents/incidents.json --file <snapshot.json> --local`)
- `bun run build` — `vite build` (produces `.svelte-kit/cloudflare/` consumed by `src/worker.ts`)
- `bun run preview` — preview the production build
- `bun run check` — `svelte-kit sync && svelte-check` (TypeScript + Svelte diagnostics)
- `bun run lint` — `oxfmt --check && oxlint` (Oxlint covers `.svelte` `<script>` blocks; shadcn `ui/` is ignored)
- `bun run format` — `oxfmt` (`.svelte` via its bundled Prettier)

Run `bun test scripts/famous-routes.test.ts` for GPX and altitude checks.

Local secrets: copy `.dev.vars.example` → `.dev.vars` (gitignored) and fill in `CONSELL_POINTS_URL`, `CONSELL_LINES_URL`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET` (and optionally `POSTHOG_KEY`). Use Cloudflare Turnstile's always-passing test pair locally.

## Architecture

### Single-worker layout (web + cron)

`src/worker.ts` is a thin wrapper that re-exports the `fetch` handler from `adapter-cloudflare`'s generated worker (`.svelte-kit/cloudflare/_worker.js`) and adds a `scheduled` handler that calls `runCron`. `wrangler.toml` points `main` here, so SvelteKit and the cron cohabit one worker. The build artifact only exists after `vite build`, hence the `@ts-ignore` on its import.

**`wrangler.build.jsonc` — do not delete.** As of `@sveltejs/adapter-cloudflare` v7, the adapter writes its generated (fetch-only) worker to whatever `main` points at in the wrangler config it reads, **deleting the file there first**. If it read `wrangler.toml` (`main = src/worker.ts`) it would clobber our wrapper on every build, dropping `scheduled()` from the deploy — the cron then fails at runtime with `Handler does not export a scheduled() function`. So `svelte.config.js` passes the adapter a separate build-only config (`config: './wrangler.build.jsonc'`) whose `main` points at the adapter's own output path (`.svelte-kit/cloudflare/_worker.js`). `wrangler deploy` still reads `wrangler.toml` and bundles `src/worker.ts`. The build config duplicates only `name`, `compatibility_date`/`flags`, and `assets.directory`/`binding` — keep those in sync with `wrangler.toml`; **all bindings/vars/crons/routes live solely in `wrangler.toml`.**

**Manual cron run**: `GET https://mallorcacyclingroads.cc/admin/cron` runs `runCron` and returns its JSON report. `src/worker.ts` routes that path to `handleAdminCron` (`src/lib/server/admin-cron.ts`) before SvelteKit. A Cloudflare Access app ("mallorcacyclingroads – manual cron", email one-time PIN, owner only) guards the path, and the handler also verifies the `Cf-Access-Jwt-Assertion` JWT with `jose` against `ACCESS_TEAM_DOMAIN`/`ACCESS_CRON_AUD`, so the path stays closed if the Access app is removed. `ctx.access` can't be used: Workers with static assets run behind a router that doesn't pass it on. Locally: `bun run build && bunx wrangler dev --test-scheduled`, then `curl localhost:8787/cdn-cgi/local/scheduled`.

`wrangler.toml` defines:

- R2 binding `INCIDENTS` (bucket `mallorca-cycling-incidents`)
- KV binding `SHARES` (shared routes, deleted after 3 days)
- Workers AI binding `AI` (used only by the cron, see incident notes below)
- Cron `0 */6 * * *` (every 6 hours UTC)
- Custom domain route `mallorcacyclingroads.cc`
- `vars.TURNSTILE_SITE_KEY`, `vars.ACCESS_TEAM_DOMAIN`/`ACCESS_CRON_AUD` and `vars.POSTHOG_KEY` (public); secrets set via `wrangler secret put`

### Incidents pipeline

1. **Cron** (`src/lib/server/cron.ts`) iterates `IncidentsProvider` instances, asking each for `CYCLING_ROADS` (curated list in `src/lib/cycling-roads.ts`) and keeping whatever passes `affectsRiders` (`src/lib/incidents.ts`): full closures, restricted access (e.g. residents only) and traffic cuts. Roadworks that only warn (`Precaució`, `Sense restriccions`, `Estrenyiment de calçada`, `Trànsit altern`) are dropped as noise on a bike. **Partial-failure tolerant**: if any provider succeeds the merged result is written to R2 key `incidents.json`; if **all** providers fail nothing is written, preserving last-known-good data.
2. **Partner race links** (`src/lib/server/race-links.ts`): before notes are grouped, `linkPartnerRaces` fetches Mallorca Runs' public calendar (`https://www.mallorcaruns.com/feeds/races.ics`, our partner) and points each `Sports` incident's `moreInfoUrl` at the race's Mallorca Runs page (tagged `utm_source=mallorcacyclingroads.cc&utm_medium=referral`) instead of the Consell's link, usually Elitechip's sign-up page. Matched by Elitechip slug (Mallorca Runs imports most races from Elitechip, so `slugify(SUMMARY)` equals the slug in `elitechip.net/.../competicions/<slug>`), else by the race name (edition numeral and year dropped) appearing in the remark on a day the incident covers. If the feed fails the Consell's links stay. The UI spots these links with `isMallorcaRunsUrl` and shows them as a "Race info on Mallorca Runs" chip (`mallorca-runs-link.svelte`) instead of a plain source link, in both the map tooltip and the route-check banner.
3. **Incident notes** (`src/lib/server/incident-notes.ts`): providers emit raw `notes` (the source's free-text remark, Catalan for the Consell) and `moreInfoUrl`. The same remark repeats across every stretch of an event, so `groupIncidentNotes` groups them by content hash into a snapshot-level `notes` table and leaves only a `noteId` on each incident. Each distinct note is condensed once by Workers AI (`@cf/google/gemma-4-26b-a4b-it`, strict JSON schema, thinking off — ~7 neurons/note) into an untranslated `eventName` plus a short per-locale `summary` (the reason only — no schedule, lanes, sides, detours). Results are cached in R2 key `incident-notes.json` keyed by hash of prompt version + model + text + URL, so the model only runs for unseen text; entries for notes that left the feed are pruned. **Bump `PROMPT_VERSION` when changing the prompt or schema.** Failed or invalid generations are not cached (retried next run) and the UI falls back to the raw text (`src/lib/components/incident-note.svelte`).
4. **R2 store** (`src/lib/server/incidents-store.ts`) wraps reads behind a Cloudflare edge cache (`CACHE_KEY = https://cache.internal/incidents.json`, TTL 1h). After every cron write, `invalidateIncidentsCache` deletes the cache entry so the next request repopulates from R2. Date strings are revived to `Date` on read.
5. **Page load** (`src/routes/+page.server.ts`) calls `readIncidents(platform.env.INCIDENTS, platform.caches.default)` and returns the snapshot (`incidents`, `notes`, `generatedAt`) plus `turnstileSiteKey` to the client.

### Provider abstraction

`src/lib/server/incidents/provider.ts` exposes an abstract `IncidentsProvider` with shared helpers: `parseJsonOrJsonp` / `parseJsonp` (for `cb({...})` JSONP wrappers) and `utm31nToLngLat` (UTM Zone 31N → WGS84 via `proj4`). Adding a new source = subclass it and append the instance in `cron.ts:buildProviders`. The current implementation `ConsellDeMallorcaArcGisProvider` reads the Consell's ArcGIS REST layers (`f=json`): an `incidencies` point layer (metadata) joined to a `trams` polyline layer (geometry) by `idlocalit` — note `idinciden` is _not_ unique, one incident spans several road stretches. Both layers already ship WGS84 coordinates and epoch-millisecond dates; the provider still checks the declared `spatialReference` and reprojects UTM 31N if the endpoint ever serves it. A road is treated as closed when `gravetat`/`afeccio` is `TANCADA`; `isRestricted` is set when `gravetat` is `CIRCULACIÓ AMB RESTRICCIONS` or `afeccio` is `Circulació restringida` (open only to some users, e.g. residents); `hasTrafficCuts` is set from an `afeccio` naming a cut (`Tall de carril`, `Tall mòbil`, `Talls intermitens`). Iteration is driven by the **point** layer so a row with no matching stretch (a PK marker) still comes through with its anchor point as its only geometry.

The shared `Incident` type (`src/lib/incidents.ts`) is a `MultiLineString` in WGS84 `[lng, lat]` plus an optional `location` anchor point and metadata; geometry must already be in WGS84 by the time it leaves the provider. `coordinates` may be empty when the source only pins a point — consumers must handle that (see route checking below).

### Route checking

Two entry points feed a single reactive checker (`src/lib/route-check.svelte.ts`, exported via `createRouteChecker`):

- **GPX**: parsed entirely client-side in `src/lib/gpx.ts` via `@tmcw/togeojson` + DOMParser.
- **Komoot URL**: posted to the SvelteKit form action `?/komoot` in `+page.server.ts`. Komoot's API is CORS-blocked from browsers, so the fetch must run server-side. The action is gated by Cloudflare Turnstile (`verifyTurnstile`) — the client widget posts a token alongside the URL.
- **Famous route**: `checker.loadFamous(slug)` (source `famous`), from the sidebar list (`famous-routes.svelte`), from `/?route=<slug>`, or on a route page. See _Famous routes_ below.

A parsed route carries `elevations?: (number | null)[]`, one per coordinate (GPX `<ele>`, Komoot `alt`). The shared shape (`RouteLine`), `toXY` and the height helpers live in `src/lib/geo.ts`.

`findAffectedIncidents` (in `gpx.ts`) does a bbox prefilter (with a meters→degrees pad) before per-track-point distance checks against each incident line via `@turf/point-to-line-distance`. Incidents with no line geometry fall back to measuring their `location` against the track _line_ — not against its vertices, which sit tens of meters apart and would let a route pass straight over a marker unflagged. Default tolerance 25 m. The loop yields to the event loop every 10 incidents to keep the spinner painting. `incidentSpans` gives the track index runs near each incident; the altitude chart draws them as closure bands.

### Elevation

`src/lib/elevation.ts` turns a route into a `Profile` (`buildProfile`): cumulative distance, samples every `max(25 m, length/600)` smoothed over ±100 m, gain/loss with a 3 m hysteresis, highest point, and climbs (≥1 km at ≥3 %; a dip of more than 10 m ends one). Grades are fractions (0.07 = 7 %). `checker.profile` is null without heights or when `routeHidden`. `altitude-visualizer.svelte` is an SVG chart (no chart library): area filled by grade band, closure bands in the status colours from `src/lib/incident-status.ts`, climb brackets, and a crosshair tied to `checker.hoverIndex`, which the map's hover marker shares in both directions.

### Weather (MET Norway)

Forecasts come from MET Norway Locationforecast 2.0 `/complete` (free, commercial use allowed, data CC BY 4.0: credit "MET Norway" wherever it's shown). `src/lib/server/weather.ts`:

- Its terms require an identifying `User-Agent` (ours names the site and `/support`) and at most 4 decimals; we round to 2 (about 1 km) so cache entries get reused.
- Responses are cached in `caches.default` under `https://cache.internal/metno/?…`, fresh until `max(Expires, now + 3 h)` (MET asks for at least that outside the Nordics), kept 24 h, revalidated with `If-Modified-Since`; a stale copy is served if MET fails.
- Gusts and rain chance are often missing outside the Nordics, so both are optional. Wind is converted via `meta.units`.

`src/lib/weather.ts` (shared) summarises 06:00–20:00 `Europe/Madrid` of a day (`summarizeDay`, `null` past the horizon) and picks the point a route is forecast at (`routeWeatherPoint`: halfway along it; the island is small enough for one). `GET /api/weather?p=lat,lon[,ele];…&date=yyyy-MM-dd` (max 6 points, on-island only) feeds `route-weather.svelte`, which shows one line for the ride date and refetches when `checker.rideDate` changes. A Strava share shows no weather (it would reveal the route). The sidebar's `today-weather.svelte` uses a streamed promise from `loadHome`. Fixed spots live in `src/lib/weather-spots.ts` (`TODAY_SPOTS`, and `REGION_SPOT` per region).

### Famous routes

`src/lib/famous-routes/catalog.ts` lists the rides from Palma, Pollença and Alcúdia and the individual climbs. Run `bun scripts/build-famous-routes.ts [track-id…]` to regenerate the checked-in GPX files and `data/meta.json` previews. The builder checks road types, tunnels and elevation data. Road numbers come from the catalogue. Review generated routes before committing. Route IDs match the route slug and climb IDs use `climb-<slug>`. The map and download endpoint use the same GPX file. Keep the OpenStreetMap, BRouter and SRTM credit.

### Content pages (SEO)

Server-rendered in all four locales, inside `content-page.svelte` (Explore nav, breadcrumbs, `BreadcrumbList` JSON-LD plus each page's own nodes). Status comes from `src/lib/server/status.ts` (`roadsStatus` by road number, `routeStatus` by geometry; today plus the next 14 days):

- `/where-to-ride` (`?day=tomorrow`): regions and rideable famous routes ranked by `src/lib/server/where-to-ride.ts` from numbers only (wind, gusts, rain, incidents); `pickReason` writes the reason. No hand-made "sheltered" rules.
- `/routes`, `/routes/[slug]` (map, altitude, date picker, weather, `TouristTrip`), `/routes/[slug].gpx` (non-localized download).
- `/climbs`, `/climbs/[slug]` ("Is X open today?").
- `/events`, `/events/[slug]`: race-day closures for recurring events in `RACE_EVENTS` (`src/lib/events/catalog.ts`, labels in `index.ts`; `bun test scripts/events.test.ts`), each matched to the feed by a regex over the note's `eventName` and text; the index also lists other named events in the feed. URLs stay the same every year. Set `next` only from the organiser or a published listing, cite it in a comment, and update it once that edition has passed (the page falls back to `month`). `SportsEvent` JSON-LD is emitted only while `next` is ahead.
- `/regions`, `/regions/[id]` show the region’s cycling roads and link to matching GPX routes and climbs. `src/lib/region-roads.json` contains OpenStreetMap road geometry (© OpenStreetMap contributors, ODbL) from the Geofabrik Balearic Islands extract, matched by road reference and simplified to 100 m.

### UI

- Incidents render in four states, keyed by colour on the map, legend and altitude chart (`STATUSES` in `src/lib/incident-status.ts`): closed (`#bf342b`), restricted access (`#7843ba`), traffic cuts (`#b65309`), and bus-only closures (`#23754c`, see `isBusOnlyClosure`). Restricted hits count as route blockers like closures. Bus-only hits are kept out of the route checker's `affected` list — they get their own note in `route-check-banner.svelte` instead of counting as blockers.
- **Svelte 5 runes mode is forced** in `svelte.config.js` for everything outside `node_modules`. Prefer `$state`, `$derived`, `$props`, `$effect`. Stateful modules use the `.svelte.ts` suffix (e.g. `route-check.svelte.ts`).
- Components under `src/lib/components/ui/` are **shadcn-svelte** primitives — installed via the CLI (config in `components.json`, style `nova`, base color `neutral`, icons via `lucide`). When adding new ones, use the shadcn-svelte CLI rather than hand-rolling.
- Map rendering uses **MapLibre GL** wrapped by Svelte components in `$lib/components/ui/map/` (`Map`, `MapRoute`, `MapMarker`, `MapControls`, popup/tooltip helpers). Theme syncs with the `theme` store and Tailwind's `dark`/`light` classes on `<html>`.
- **Strava branding** follows https://developers.strava.com/guidelines/ (checked when Strava reviews the app to lift its 10-athlete cap): the official, unmodified assets live in `static/strava/` (Connect button at 48px; "Powered by Strava" via `powered-by-strava.svelte`, black/white by theme), and a Strava-sourced route shows a literal, untranslated **"View on Strava"** link (`checker.stravaRouteId`, set only by the Strava load path). Every Strava API call needs the visiting athlete's own OAuth token — the API Agreement (§2.3) forbids showing one user's Strava data to another, so never fetch routes with a shared/app token.
- Tailwind v4 via `@tailwindcss/vite`; the stylesheet lives at `src/routes/layout.css` (also referenced by `sortTailwindcss.stylesheet` in `.oxfmtrc.json` and `components.json`).

### Share links

A share is saved in the KV namespace `SHARES` and opened at `/share/<id>`. Share opens `share-dialog.svelte`: once Turnstile passes it posts the route to the `?/share` form action, which checks it with `parseStoredShare` (`src/lib/share.ts`) and saves it with `saveShare` (`src/lib/server/shares.ts`) as JSON `{ coordinates, elevations?, name?, date?, strava?: { routeId } }` (no `elevations` with `strava`) under a random 10-char id; KV deletes it after 3 days (`expirationTtl`). The dialog then shows the link and a button that opens the OS share sheet (`navigator.share` needs a fresh tap, so it can't open straight after the request). The Share button is hidden where `navigator.share` is missing and on `/share/[id]` (a shared route isn't re-shared). `src/routes/share/[id]/` renders the landing page with `loadHome` (`src/lib/server/home.ts`) plus `shared` (`null` once expired); the page tells it apart by `page.route.id === '/share/[id]'`, marks it `noindex` and uses the `share_meta_*` title and description. The route is simplified (Douglas–Peucker, 10 m) before saving, so `checker.loadShared` refills it to a point every 20 m (`densify(route, step)`, which interpolates heights too), since the checker measures from track points. A Strava route is checked on the share page but not drawn (`checker.routeHidden`); the banner says so and links to Strava. The free plan allows 1,000 KV writes a day.

### Analytics (PostHog)

Usage analytics go to a PostHog project on the EU cloud. Everything is off while `POSTHOG_KEY` is unset: the SDK isn't loaded, there's no cookie prompt and server capture is skipped (partner links still work). Code lives in `src/lib/analytics/`: `config.ts` (proxy and PostHog EU origins), `events.ts` (event types and their fixed value lists), `partner-links.ts`, `client.svelte.ts` (the browser SDK and consent).

- **Consent**: `cookie-consent.svelte` sits over the map in `+page.svelte` and blurs it until the visitor answers (Accept and Decline weigh the same). It isn't shown on `/support`, where its "Learn more" link leads. The SDK runs with `cookieless_mode: 'on_reject'` + `opt_out_capturing_by_default: true`: until the visitor answers, and after they decline, events are still sent cookieless (no storage; PostHog hashes IP + user agent per day). Accepting calls `opt_in_capturing()`, which turns on cookies, session replay (inputs masked), autocapture, heatmaps, dead clicks and exception capture. The support page's privacy section has a link that calls `resetCookieChoice()` to ask again. Without the cookieless fallback, visitors who ignore or decline the banner wouldn't be counted at all.
- **Client events** (`track()`, typed `ClientEvent`): `route_checked` (`source` gpx/komoot/strava/share/famous; `outcome` clear/blocked with `affected_count`, or error with a `failure` code), reported by `runCheck` in `route-check.svelte.ts` (a thrown `RouteCheckError` carries its failure code), `ride_date_picked`, from the checker's `rideDate` setter (only UI picks go through it) once per route, and `partner_click` (`partner`, `placement`, Mallorca Runs `race` slug) on partner links, on click and middle click (see partner links below). `locale` and `cf_country` (Cloudflare's `request.cf.country`, from `+layout.server.ts`) are super properties.
- **Proxy**: the browser SDK sends to `rlx.mallorcacyclingroads.cc`, PostHog's managed reverse proxy (a DNS record pointing at PostHog, set up in PostHog), so blockers don't drop events. It never runs our worker: don't proxy PostHog through the worker, every event and replay chunk would count against the free plan's 100k requests/day.
- **Server** (`src/lib/server/analytics.ts`, `posthog-node`'s Workers build, one client per request with `flushAt: 1`, `flushInterval: 0`): `captureServer` sends `strava_connected` (ok/denied/failed, from the OAuth callback); `captureServerError` sends 5xx errors from `handleError` in `hooks.server.ts` and cron failures (failed providers, and whole-run failures, scheduled or manual, via the `reportError` callback `src/worker.ts` passes to `runCron`). `trackingContextHandle` (first in `handle`) puts a `TrackingContext` on `event.locals`: IP (`CF-Connecting-IP`), user agent, URL, referrer, country, and the browser's PostHog `distinct_id`/session id. Those come from the `X-POSTHOG-*` headers posthog-js adds to same-origin fetches (`tracing_headers`), or, for page navigations like the Strava callback, from the cookie posthog-js keeps (`ph_<key>_posthog`, only there once the visitor accepts). So server events land on the same person and session as the browser's; without ids they use `anon-<ip>-<user agent>`. Call sites pass `requestTarget(event)`.
- **Partner links** are direct links to the partner (`partnerLink(partner, raceUrl?)` in `src/lib/analytics/partner-links.ts`, never by hand): the home or Mallorca Runs race page with our UTM tags, opened in a new tab, the click counted in the browser as a `partner_click` client event. There is no `/go` redirect: Mallorca Runs asked for a link search engines can follow, so theirs has no `nofollow`; Catalina's keeps it.
- Custom event properties come only from the lists in `events.ts`: never send a route, file or route name, Strava id or anything free-form. Keep the support page's privacy section (`support_privacy_analytics_*`) in step with what's collected.
- PostHog project settings this relies on: **cookieless tracking enabled** (Settings → Web analytics), otherwise every pre-consent or declined event is dropped; **session replay on** (Settings → Session replay); **Discard client IP data** on.

### Static pages

`src/routes/support/+page.svelte` is the public support / contact page (linked from the homepage footer and required by Strava's API terms). It documents the contact email and the project's data-handling stance: GPX is parsed client-side, Komoot URLs are fetched server-side without persistence, Strava OAuth tokens live only in httpOnly cookies on the user's browser, shared routes are saved in KV for 3 days, then deleted, a few rounded points of a checked route go through our worker to MET Norway for the weather, and usage goes to PostHog EU: cookieless until the visitor accepts cookies, then with cookies and session replay. Keep that page in sync with any change to how user-supplied data is handled. Cross-route links must use `resolve()` from `$app/paths` (convention only: Oxlint has no Svelte rules, so nothing enforces it).

### Internationalization (Paraglide)

i18n is handled by **Paraglide JS** (`@inlang/paraglide-js`). Four locales: `en` (base), `de`, `es`, `ca`. Sources: `messages/<locale>.json` (each keyed identically); project config in `project.inlang/settings.json`; the Vite plugin compiles into `src/lib/paraglide/` (gitignored, also in the `ignorePatterns` of `.oxfmtrc.json` and `.oxlintrc.json`).

- **Adding/changing strings**: edit every `messages/*.json` (keys must match across files), then `bun run dev` (vite plugin recompiles) or run `bunx @inlang/paraglide-js compile --project ./project.inlang --outdir ./src/lib/paraglide` manually. The manual compile uses Paraglide's default strategy, not the one in `vite.config.ts`, so it drops URL-based locales: a running dev server then serves every `/de/`, `/es/`, `/ca/` page in English until `src/lib/paraglide` is deleted and the server restarted. Prefer letting the Vite plugin compile. Use `m.<key>()` from `$lib/paraglide/messages` in components; pass placeholders as `m.foo({ name: 'x' })`. There is no built-in pluralization helper — use `_one`/`_other` keys + a ternary in the call site (see `home_closures_one`/`_other` in `+page.svelte`).
- **Locale resolution strategy** (`vite.config.ts`): `['cookie', 'preferredLanguage', 'url', 'baseLocale']`. Order matters — cookie wins so the language switcher is sticky, then browser `Accept-Language`, then URL prefix, then `en`. Paraglide's middleware (`src/hooks.server.ts`) issues a 307 to the localized URL when the resolved locale and the URL locale disagree (only on `Sec-Fetch-Dest: document` requests).
- **URL shape**: English is at `/`, others get prefixes (`/de/`, `/es/`, `/ca/`). The reroute hook (`src/hooks.ts`) strips the prefix so SvelteKit routes once. **Exception**: paths in the regex `NON_LOCALIZED` (`/sitemap.xml`, `/robots.txt`, `/api/…`, `/routes/<slug>.gpx`, and any `/<locale>/sitemap.xml` etc.) are not localized — their localized variants must 404, and the canonical path must not redirect. Mirror this with `routeStrategies: [..., { exclude: true }]` in the Vite plugin so the middleware doesn't redirect them either. **When adding more locales or non-localized paths, update both the regex in `src/hooks.ts` and `routeStrategies` in `vite.config.ts`.** The browser runs `routeStrategies` through its native `URLPattern` (regex groups compile with the `v` flag), which rejects some patterns the server's polyfill accepts: test a new one in Chromium, e.g. `[^/]` must be written `[^\/]`.
- **SEO**: `+layout.svelte` emits per-locale `canonical`, `og:url`, `og:locale`, JSON-LD `inLanguage`, and one `<link rel="alternate" hreflang="...">` per locale plus `hreflang="x-default"` (English). The sitemap (`src/routes/sitemap.xml/+server.ts`) emits `routes × locales` URLs each with full `xhtml:link` alternates — when adding a route, append it to its `ROUTES` array (famous routes, climbs and regions are added from their data modules).
- **Language switcher**: `src/lib/components/language-switcher.svelte` (mounted next to the theme toggle on home + support). Calls Paraglide's `setLocale()` which writes the `PARAGLIDE_LOCALE` cookie and navigates to the localized URL. To add a locale: append to `project.inlang/settings.json`, create `messages/<code>.json`, recompile, and add a name to the `NAMES` map in the switcher.
- **Translating the cycling-road region metadata**: `src/lib/cycling-roads.ts` is the source of truth for region IDs. The support page maps each `region.id` to a message key via `REGION_NAME` / `REGION_DESCRIPTION` lookup tables — keep those tables in sync with `cycling-roads.ts` and the `region_*` keys in every message file.

### Path aliases

Standard SvelteKit: `$lib` → `src/lib`, `$app/*` from the runtime. `tsconfig.json` extends `.svelte-kit/tsconfig.json`, so run `svelte-kit sync` (or `bun run check`) if alias resolution looks broken after changing config.

## Conventions

- **Oxfmt** (`.oxfmtrc.json`): tabs, single quotes, no trailing commas, 100-col print width, Svelte support and Tailwind class sorting. **Oxlint** (`.oxlintrc.json`): `correctness` category as errors. Always run `bun run format` before committing.
- **Dates/times**: use Luxon (`DateTime` from `luxon`) for parsing, formatting, and zone conversion in user-facing code. Display times in `Europe/Madrid` (e.g. `DateTime.fromISO(iso).setZone('Europe/Madrid').toFormat('dd LLL HH:mm')`). The Consell provider needs no date parsing — its feed carries epoch milliseconds.
- **Platform bindings** are typed in `src/app.d.ts` under `App.Platform.env`; add new R2/var/secret bindings there _and_ in `wrangler.toml`.
- New incident sources: implement `IncidentsProvider`, add to `buildProviders` in `cron.ts`, surface any new env vars in `app.d.ts`, `wrangler.toml`, `.dev.vars.example`, and the `CronEnv` type.
- The `CYCLING_ROADS` whitelist in `src/lib/cycling-roads.ts` excludes motorways/autovías where bikes are banned (Ma-1, Ma-13, Ma-19, Ma-20, Ma-30) and is segment-aware for partially-banned roads (Ma-11, Ma-11A, Ma-15) — read the header comment before editing.
