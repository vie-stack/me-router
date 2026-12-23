# AGENTS.md

Guidance for coding agents working in this repository.

## What this repo is

`vie-stack/me-router`: Me Router, map navigation for smart watches and smart bands. A pnpm
monorepo, TypeScript everywhere, oxlint, Vitest. License AGPL-3.0-only (`LICENSE`; every
`package.json` says `"license": "AGPL-3.0-only"`).

- `packages/core` (`@me-router/core`): the logic both apps share, with no framework and no DOM (it
  runs on the band too). Built with rolldown into `dist/`; the apps and the tests run it from source.
- `apps/wearos` (`@me-router/wearos`): the Wear OS app. Solid 2 (`solid-js` ^2) on
  `@js-stack/renderer` (WebGL) with `@vie-stack/focus`, Vite, in a Capacitor Android app.
- `apps/miband` (`@me-router/miband`): the Xiaomi Smart Band app, a Xiaomi Vela JS quick app
  (`docs/platforms.md` says why Vela and not Zepp OS). Its pages follow Vela's own format (`.ux`);
  their logic is TypeScript in `lib/`, built by rolldown with the core and i18next into
  `src/common/me-router.js` (not committed).
- `vendor/stack`: git submodule of `vie-stack/stack`. `@js-stack/renderer` and `@vie-stack/focus`
  are not on npm yet: the Wear OS app runs them from source (aliases in `vite.config.ts`, `paths`
  in `tsconfig.json`). Clone with `--recursive` or run `git submodule update --init`.
- `.oxlintrc.json`: the vie-stack repos' shared config; correctness rules are errors, suspicious
  ones warnings; a rule that misfires is turned off there with a one-line reason.
- `.github/workflows/ci.yml`: lint, typecheck, test, build, and that the band's icon is its
  script's output.

## Commands

pnpm 10, Node 22+ (24+ for Capacitor's CLI). From the repo root:

```bash
pnpm install
pnpm dev          # the Wear OS app on http://localhost:5210 (?round=1&simulate, see README)
pnpm lint
pnpm typecheck
pnpm test         # Vitest: packages/core and apps/miband/lib, from source
pnpm build        # the core's dist/, the Wear OS web build, the band's module
pnpm --filter @me-router/wearos build:android    # the debug APK (JDK 21, Android SDK)
pnpm --filter @me-router/wearos release:android  # the release APK, unsigned
pnpm --filter @me-router/miband rpk              # the band's debug RPK (Xiaomi's aiot-toolkit through npx)
pnpm --filter @me-router/miband icon             # the band's icon again: src/common/icon.png
```

## The core (`packages/core/src`)

| File            | What it holds                                                                                                                                                                                                        |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `config.ts`     | The servers (tiles, routes, search) with OpenStreetMap's community servers as defaults, `makeConfig` to replace them, the attribution, and `FetchLike` (`fetch`, or the band's request API wrapped as it).             |
| `geo.ts`        | Points, distances, bearings, the nearest point of a segment, encoded polylines.                                                                                                                                     |
| `tiles.ts`      | Web Mercator: points to world pixels, the tiles that cover a view (centre first), points to the screen and back, panning, a line on the screen, the zoom that fits a line.                                          |
| `route.ts`      | The OSRM-compatible route client: the request URL, `parseOsrmRoute` (one line for the route, steps with their maneuver and where it is along the route), `RouteError` codes (`network`, `noRoute`, `server`).      |
| `guidance.ts`   | `createGuidance`: a position put on the route; the next maneuver, its distance, the road, what is left; alerts (`prepare`, `now`, `arrived`, `offRoute`) once each, at distances by way of travel; `VIBRATION`.     |
| `navigation.ts` | `createNavigation`: a trip from a destination to arriving: waits for a position, routes, guides, asks again off the route (at most every 10 s), says when to buzz. Both apps run it.                                |
| `maneuver.ts`   | A maneuver's arrow as lines in a 100 box, drawn on any 2D canvas (`drawArrow`), and its text key (`instruction`).                                                                                                    |
| `format.ts`     | Distances and times as the wrist shows them.                                                                                                                                                                         |
| `search.ts`     | Nominatim search, nearest first.                                                                                                                                                                                     |
| `places.ts`     | Saved and recent places in any string store, with a `version`.                                                                                                                                                       |
| `link.ts`       | The phone's messages: `merouter://go?...` and `geo:` links, JSON destinations and positions.                                                                                                                         |
| `simulate.ts`   | Positions along a route at a speed, for tests and `?simulate`.                                                                                                                                                       |
| `i18n.ts`, `locales/*.json` | The texts of both apps in English (default) and Vietnamese, as i18next resources, the same keys in both (`locales.test.ts`).                                                                             |
| `fixtures.ts`   | A small OSRM answer for the tests (not in the package).                                                                                                                                                               |

## Wear OS (`apps/wearos`)

| File                    | What it holds                                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/main.tsx`          | The renderer (the window's CSS size, the screen's pixel ratio), the focus engine, keys, the crown, the phone's messages, the location, the first screen.                                        |
| `src/env.ts`            | The stage size, round or square, and the insets and chords that keep content inside a round screen.                                                                                              |
| `src/watch.ts`          | The `Watch` plugin (`MainActivity.java`, `WatchPlugin.java`): the shape, the crown, the phone's messages, keeping the screen on; a browser's wheel and `?to=` in the dev server.                 |
| `src/store.ts`          | The state: the screen and Back, the trip, the position, the places, the map's zoom and follow.                                                                                                   |
| `src/location.ts`       | The WebView's geolocation, or `?simulate`.                                                                                                                                                        |
| `src/pointer.ts`        | Touch and mouse on the canvas: taps, drags, hover; touch hides the focus ring, keys and the crown show it.                                                                                       |
| `src/ui/`               | `Button` (hover: background; focus: a ring outside; no scale), `List` (a column that scrolls by drag and follows the focus), `MapView` (tiles, the route on a canvas texture, dots), `Arrow`, `Attribution`. |
| `src/screens/`          | `Home` (the map), `Menu` (where to), `Search`, `Place`, `Guide` (turn by turn).                                                                                                                   |
| `src/i18n.ts`           | i18next with the core's texts; `t` follows the language signal, so text changes in place.                                                                                                       |
| `android/`              | The Capacitor project (committed; its build outputs and the copied `dist/` are not). `dev.viestack.merouter`, a standalone Wear OS app; `merouter://go` and `geo:` links open it.               |

Notes:

- The renderer draws no rotation: the map is north up. Lines (the route, the arrow) are drawn on
  a canvas and shown as a dynamic texture.
- Pictures load on the page (`imageWorker: false`): OpenStreetMap's tile servers block requests
  without a `Referer`, which a `blob:` worker does not send (`docs/data.md`).
- Search runs on Enter or when the keyboard closes, never while typing (Nominatim's usage policy).
- The crown zooms the map screens and moves the focus in lists; a drag pans the map and scrolls
  lists; swipe to dismiss is off (`styles.xml`) so a drag stays the app's.

## Mi Band (`apps/miband`)

| File                    | What it holds                                                                                                         |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `lib/band.ts`           | The band's app on the core, apart from the band's modules: the trip, the places, the map view, what each page shows. |
| `lib/platform.ts`       | The band's modules (`@system.fetch`, `storage`, `vibrator`, `geolocation`, `interconnect`) behind the core's interfaces. |
| `lib/vela.d.ts`         | Types for the parts of the band's modules used.                                                                        |
| `lib/i18n.ts`           | i18next with the core's texts.                                                                                         |
| `src/`                  | The quick app: `manifest.json`, `app.ux`, `pages/index` (map and guidance), `pages/places` (where to, settings).      |
| `scripts/icon.mjs`      | Draws `src/common/icon.png`, the Wear OS icon's shape. Change it there, never the PNG: CI draws it again.             |

## Rules

- All code is TypeScript (the band's `.ux` page scripts are kept to calls into `lib/`; the icon
  script is plain Node). Packages are built with rolldown where they are built.
- Texts go through i18next with keys in both `packages/core/src/locales/en.json` and `vi.json`;
  English is the default.
- Focus and hover: the mouse over an item changes its background, never an outline; focus from
  keys or the crown draws a ring outside the item; nothing scales on focus.
- Map and routing data are open (OpenStreetMap, OSRM, Nominatim) and every server is replaceable.
  OpenStreetMap's attribution is always on the map. Do not name commercial map or navigation
  products in code, comments, docs or commits.
- Commit messages and PR titles are short plain sentences, no prefix. No co-author or tool
  attribution lines in commits or PRs.
- A change to a command, folder or rule updates this file and the README in the same PR.
