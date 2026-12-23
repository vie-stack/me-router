# Which platform the Mi Band app is for

Decided for the first version, December 2026.

## The question

Xiaomi's bands have had two app platforms:

- **Zepp OS** mini apps: the platform of the bands made with Xiaomi's former partner, up to
  **Mi Band 7** (2022). Later Zepp OS devices are the partner's own watches, not Xiaomi's bands.
- **Xiaomi Vela JS** quick apps (Xiaomi HyperOS on wearables, on the Vela RTOS, which is built on
  NuttX): Xiaomi's own platform from **Smart Band 8** (2023) on: Smart Band 8, 8 Pro, 9, 9 Pro, 10,
  and the bands since, and Xiaomi's Watch S and Redmi Watch lines.

## The pick: Xiaomi Vela JS

The bands sold now run Xiaomi Vela, so a Zepp OS app would only reach bands three or more
generations old. The Mi Band app is a Vela JS quick app (`apps/miband`).

What that means for the app:

- **Pages** are `.ux` files (template, script, style), a Vue-like framework, built into an `.rpk`
  by Xiaomi's `aiot-toolkit`. The page scripts are thin: they call `lib/` (TypeScript, with the
  core and i18next), built by rolldown into one ES module.
- **Screens**: Smart Band 10 is a 212 by 520 capsule (`designWidth: 212`); Smart Band 9 is 192 by
  490 and the 8 Pro and 9 Pro 336 by 480, which the flex layouts follow.
- **Network** goes through the phone's connection (`@system.fetch`). **Location** is
  `@system.geolocation` where the band has it, else positions the phone sends.
- **The phone** talks to the app through `@system.interconnect`.
- **Vibration**: `@system.vibrator` has two kinds, short and long, and no pattern: the core's
  alerts are played as them.
- **No keyboard**: destinations on the band are saved, recent, or sent from the phone.
- **Sideloading**: there is no store for third-party band apps; a debug RPK installs through the
  emulator, or on a band through the phone's companion app.

## What is not tested yet

The RPK builds with `aiot-toolkit` 2.0.5 (which checks the pages: it refused `:active` styles,
for one). It has not run on the Vela emulator (it comes with AIoT IDE) or on a band yet, so the
calls to the band's modules, the image tiles and the canvas need that check.
