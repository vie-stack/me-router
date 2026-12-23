# Me Router

Map navigation for smart watches and smart bands: the map around you, a destination from search,
your saved places or your phone, and turn-by-turn directions on the wrist (the next turn's arrow,
how far it is, the street it leads onto, and a buzz before each turn).

The first targets are **Wear OS** watches and the **Xiaomi Smart Band** (Xiaomi Vela JS). Maps,
routes and search come from open data: [OpenStreetMap](https://www.openstreetmap.org/copyright).

| Map                                         | Where to                                          | Turn by turn                                  | Vietnamese                                       |
| ------------------------------------------- | ------------------------------------------------- | --------------------------------------------- | ------------------------------------------------ |
| ![Map](docs/screenshots/wearos-1-map.png)   | ![Where to](docs/screenshots/wearos-2-where-to.png) | ![Guide](docs/screenshots/wearos-5-guide.png) | ![Tiếng Việt](docs/screenshots/wearos-6-guide-vi.png) |

## What is in the repo

| Folder           | What it is                                                                                                                                                                                                                             |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/core`  | `@me-router/core`: everything both apps share, in TypeScript with no framework and no DOM: map tile math, the route client and its maneuvers, turn-by-turn guidance, place search, saved places, the phone's messages and the texts. |
| `apps/wearos`    | The Wear OS app: Solid 2 on `@js-stack/renderer` (WebGL), in a Capacitor Android app. Round and square screens, the crown or bezel, touch.                                                                                            |
| `apps/miband`    | The Xiaomi Smart Band app: a Xiaomi Vela JS quick app (Smart Band 8 and later), its logic in TypeScript on the core.                                                                                                                  |
| `vendor/stack`   | Git submodule of [vie-stack/stack](https://github.com/vie-stack/stack): `@js-stack/renderer` and `@vie-stack/focus`, run from source.                                                                                                |
| `docs/`          | [How the band platform was picked](docs/platforms.md), [the data sources](docs/data.md), screenshots.                                                                                                                                |

## Set up

You need Node 22 or later and pnpm 10. Clone with the submodule:

```bash
git clone --recursive https://github.com/vie-stack/me-router.git
cd me-router
pnpm install
```

(In a clone made without `--recursive`: `git submodule update --init`.)

```bash
pnpm lint        # oxlint
pnpm typecheck
pnpm test        # Vitest: the core, and the band's logic
pnpm build       # the core's package, the Wear OS web build, the band's module
```

## Wear OS

### In a browser

```bash
pnpm dev         # http://localhost:5210
```

Make the window the size of a watch (for example 227 by 227 in the device toolbar, at a pixel ratio
of 2). The mouse wheel is the crown; arrows, Enter and Escape are the keys.

| Query           | What it does                                                                                                   |
| --------------- | -------------------------------------------------------------------------------------------------------------- |
| `?round=1`, `0` | A round or a square screen (else round when the window is square).                                             |
| `?simulate`     | Walks the route instead of reading the location: a fix a second (`?simulate=4`: four times as fast).           |
| `?at=lat,lon`   | Where the simulation starts (default: Hồ Chí Minh City's Opera House).                                        |
| `?to=<link>`    | A destination as the phone sends it, for example `?to=merouter://go?lat=10.7725%26lon=106.698%26name=Ch%E1%BB%A3`. |

### On a watch or the emulator

You need Node 24 or later (Capacitor's CLI), JDK 21 and the Android SDK.

```bash
pnpm --filter @me-router/wearos build:android     # debug APK: apps/wearos/android/app/build/outputs/apk/debug/app-debug.apk
pnpm --filter @me-router/wearos release:android   # release APK, unsigned
pnpm --filter @me-router/wearos open:android      # apps/wearos/android in Android Studio
```

For the emulator, make a Wear OS device in Android Studio's Device Manager (Wear OS Large Round or
Small Round, API 33 or later), start it, then:

```bash
adb install -r apps/wearos/android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n dev.viestack.merouter/.MainActivity
adb emu geo fix 106.70303 10.77651              # a position (longitude first)
adb shell am start -a android.intent.action.VIEW -d "merouter://go?lat=10.7725\&lon=106.698\&name=Ch%E1%BB%A3"   # a destination, as the phone sends it
```

The emulator's extended controls (Location → Routes) can play a route as positions, to follow the
guidance. The crown is the emulator's rotary input (Extended controls → Rotary input).

On a watch, the app asks for the location when it starts. A phone sends it a destination as a
`merouter://go?lat=..&lon=..&name=..` link or as a Wear OS Data Layer message on
`/me-router/message` (JSON: `{"type":"destination","lat":..,"lon":..,"name":".."}`).

## Xiaomi Smart Band

The band app is a Xiaomi Vela JS quick app (`.rpk`), for Xiaomi Smart Band 8, 8 Pro, 9, 9 Pro, 10
and later (see [docs/platforms.md](docs/platforms.md)). Its pages are in `apps/miband/src`; their
logic is TypeScript in `apps/miband/lib`, built with the core into `src/common/me-router.js`.

```bash
pnpm --filter @me-router/miband build          # lib/ into src/common/me-router.js
pnpm --filter @me-router/miband rpk            # the debug RPK: apps/miband/dist/dev.viestack.merouter.debug.0.1.0.rpk
pnpm --filter @me-router/miband rpk:release    # a release RPK (your signing key in apps/miband/sign)
```

`rpk` runs Xiaomi's `aiot-toolkit` with `npx`. To run it on the Vela emulator, install
[AIoT IDE](https://iot.mi.com/vela/quickapp/en/), open `apps/miband` in it and start the Smart Band
10 emulator; or push the RPK to a running emulator with `adb` as the toolkit's docs show. A real
band installs a sideloaded RPK through the phone's companion app.

The band has no keyboard: its destinations are the saved and recent places and the ones the phone
sends (`system.interconnect`: the same JSON as on Wear OS, or a `merouter://` link). Its position is
the band's location where it has one, else the phone's (`{"type":"position","lat":..,"lon":..}`).

## Map data and servers

Tiles, routes and search come from OpenStreetMap's community servers by default, which are for
light use under their usage policies. A release with real users sets its own (a self-hosted tile
server, an OSRM server, a Nominatim server) in `apps/wearos/.env.local`:

```bash
VITE_TILE_URL=https://tiles.example.org/{z}/{x}/{y}.png
VITE_ROUTE_URL=https://osrm.example.org/route/v1/{profile}/{coords}
VITE_SEARCH_URL=https://nominatim.example.org
```

See [docs/data.md](docs/data.md). The map always shows "© OpenStreetMap contributors".

## License

[AGPL-3.0-only](LICENSE).
