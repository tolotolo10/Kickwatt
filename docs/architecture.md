# Architecture

Kickwatt is one web app with two ways to run it:

- **In Chrome on Android** (or any browser with Web Bluetooth): the site at
  <https://tolotolo10.github.io/w9-custom/>, installable as a PWA. Works offline after the first visit.
- **In the Android app** ([`android/`](../android/)): a thin native shell with the same files inside its APK and a
  background Bluetooth service, so recording continues with the screen locked.

Both use exactly the same screens and logic; only the Bluetooth transport differs.

```
          ┌───────────────────────── web/ (the app) ─────────────────────────┐
          │  screens (index.html, dash.js, scene.js, more.js …)              │
          │  logic   (telemetry.js, soc.js, battery.js, health.js, trip.js …)│
          │  link    (link.js → ble.js → navigator.bluetooth)                │
          └──────────────────────────────┬───────────────────────────────────┘
                                         │ navigator.bluetooth
                 ┌───────────────────────┴───────────────────────┐
         Chrome's Web Bluetooth                          native.js (in the Android app)
                                                                 │ window.W9Native
                                                       android/ ScooterService (foreground service)
```

## The web app (`web/`)

Plain ES modules, no build step, no dependencies. Served as static files.

| Area | Files |
|---|---|
| Start-up, routing, updates | `app.js`, `shell.js`, `sw.js` (offline cache), `version.json` |
| Bluetooth | `ble.js` (connect, subscribe, reconnect), `link.js` (connection flow, status pill) |
| Scooter drivers | `drivers.js` (the list, and the one in use), `driver-iscooter.js` (W9 and iX4), `protocol.js` (their frames), `driver-i10.js`, `driver-kcq.js`, `driver-lenzod.js` (AOVO clones), `driver-m365.js`, `abilities.js` (hides what the scooter can't do), `garage.js` (separate saved data per family) |
| Live data | `telemetry.js`, `w9.js`, `control.js`, `sensors.js` (GPS, motion) |
| Battery | `pack.js` (cells and capacity of the pack in use), `soc.js` (voltage → %), `battery.js`, `health.js`, `calc.js` |
| Rides | `trip.js`, `tripstats.js`, `savedtrips.js`, `rawlog.js` (CSV ride logs) |
| Screens | `index.html`, `dash.js`, `more.js`, `features.js`, `settings.js` |
| Themes and riders | `look.js` (theme, rider and day/night choice), `scene.js` (the live scene), `backdrops.js` (Horizon and Signal), `rider.js` (Skater and Bot), `looks.css` |
| Public and test versions | `edition.js` (what the public version hides: `test-only` and `data-pub` in `index.html`) |
| Extras | `alerts.js`, `badges.js`, `backup.js`, `gmeter.js`, `sim.js` (demo mode) |
| Text | `locales/en.json`, `locales/fr.json`, `i18n.js` |
| Tools | `probe.html` (read-only Bluetooth probe), `connlog.js` (connection log), `flags.js` (test switches) |

### Scooter drivers

A driver describes one family of scooters that speak the same Bluetooth language. The rest of the app asks
`drivers.js` for the driver in use and never reads a protocol file itself (a test checks this; the demo mode, which
imitates a W9, is the exception).

| Field | Meaning |
|---|---|
| `id`, `models`, `fallbackModel` | The family, its models with the Bluetooth names that identify them, and the model assumed under any other name |
| `pack`, `tyres` (per model) | The battery it is sold with, and whether the app's tyre pressure targets are for its tyres |
| `services`, `notify`, `write` | Bluetooth services to ask for, and the channels for incoming data and commands |
| `decode(bytes)` | One notification → `{ report }` (live values), `{ limits }` (speed limits) or null |
| `modes`, `vmaxMax`, `useModel`, `capOf` | Riding modes, highest maximum speed, and the speed each mode really allows on each model |
| `commands`, `confirm` | What the app may change, and the check in the live data that the scooter took it |
| `hello`, `heartbeat`, `readLimits` | Frames that open the session and keep it going (optional) |
| `session` | For scooters that need it: a login, or questions to repeat because they don't send data by themselves |
| `reads`, `gauge` | What it reports besides speed and battery, and whether the app's own battery gauge works with it |
| `background` | What the Android service needs to follow it |

A driver only sends commands that the scooter's official app sends.

The Android service has the W9's channels and speed decoding built in (`ScooterService.kt`). For the other scooters, the
page gives it a short description from each driver's `background` entry (channels, opening questions, where the speed is),
read by `Profile.kt`. A new driver therefore needs no Kotlin change.

Data stays on the phone (localStorage and IndexedDB). More → Backup exports and restores it as a file.

## The Android app (`android/`)

Kotlin, no third-party libraries.

- **`WebHost`** keeps one WebView for the whole process. The page keeps the website's address, because rides and
  settings are stored under it, but every file comes from the APK: it works with no network from the first launch, and
  a change to the website can't break it. Only `version.json` is read from the website, to tell the rider when a newer
  APK is out. Closing the screen doesn't stop the page.
- **`native.js`** (in `web/`) runs only inside the app. It gives the page the same `navigator.bluetooth` API as
  Chrome, backed by the service, so `ble.js` and everything above it run unchanged. It also keeps the page's
  timers running while the screen is off, and saves files to Downloads.
- **`ScooterService`** is a foreground service (with a notification) that owns the Bluetooth link:
  - **LINK**: connected and passing data to the page; reconnects at once if the link drops mid-ride.
  - **REST_OFF**: no data (the scooter is off). Checks every 5 s with the app open, every 30 s to 3 min in the
    background, and links again as soon as data flows.
  - **REST_IDLE**: parked for 5 minutes with the app in the background. Lets the scooter go so it can switch
    itself off; links again once it moves, or straight away when the app is opened.
  - **OFF**: the user tapped Disconnect.

## Builds and deployment

| Workflow | Trigger | Result |
|---|---|---|
| `pages.yml` | changes in `web/` | publishes `web/` to GitHub Pages |
| `android.yml` | changes in `android/` or `web/` | builds the APK and publishes the `android-latest` release (a pull request only builds it) |
| `tests.yml` | every push and pull request | runs the test suite (`npm test`) |

Version numbers are kept in step in `package.json`, `web/version.json`, `web/state.js` and `web/sw.js`
(a test checks this).
