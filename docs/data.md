# Map data and servers

Everything comes from open data and open software, with every server replaceable by a
self-hosted one (`makeConfig` in `packages/core/src/config.ts`; the Wear OS app reads the
`VITE_*` variables of `apps/wearos/.env.local`).

| What        | Default                                                         | Format                                                   | Self-hosted                                         |
| ----------- | --------------------------------------------------------------- | -------------------------------------------------------- | --------------------------------------------------- |
| Map tiles   | `https://tile.openstreetmap.org/{z}/{x}/{y}.png`                | Raster XYZ tiles, 256 px, Web Mercator                    | Any XYZ raster tile server                          |
| Routes      | `https://routing.openstreetmap.de/routed-{profile}/route/v1/driving/{coords}` (FOSSGIS) | OSRM's `/route/v1` with `steps=true`, `geometries=polyline6` | OSRM, or a router with an OSRM-compatible answer |
| Search      | `https://nominatim.openstreetmap.org`                           | Nominatim's `/search?format=jsonv2`                      | Nominatim                                           |

## Their rules

- **Attribution**: "© OpenStreetMap contributors" is always on the map (the data is under the
  ODbL; see <https://www.openstreetmap.org/copyright>).
- **Tiles**: OpenStreetMap's tile servers ask for a valid `Referer` or `User-Agent` and answer a
  request without one with a "blocked" tile. A WebView sends its page's `Referer` from the page,
  but not from a worker made from a `blob:` URL: the Wear OS app loads its pictures on the page
  (`imageWorker: false` in `src/main.tsx`). Heavy use needs another tile server.
- **Search**: at most one request a second, and no search while typing: the app searches when
  the text is entered (Enter, or the keyboard closed).
- **Routes**: the FOSSGIS servers are a demo service for light use.

## Ways to travel

`car`, `bike` and `foot`, one OSRM server each on FOSSGIS (`routed-car`, `routed-bike`,
`routed-foot`). Guidance's distances follow them (`ALERT_DISTANCES` in
`packages/core/src/guidance.ts`): a car is told 300 m and 60 m before a turn, a bike 150 m and
30 m, on foot 60 m and 15 m; earlier when the speed says 15 seconds is further.
