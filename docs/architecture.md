# Architecture

W9 Custom is one web app with two ways to run it:

- **In Chrome on Android** (or any browser with Web Bluetooth): the site at
  <https://tolotolo10.github.io/w9-custom/>, installable as a PWA. Works offline after the first visit.
- **In the Android app** ([`android/`](../android/)): a thin native shell that shows the same site and adds a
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
| Bluetooth | `ble.js` (connect, subscribe, reconnect), `link.js` (connection flow, status pill), `protocol.js` (frames) |
| Live data | `telemetry.js`, `w9.js`, `control.js`, `sensors.js` (GPS, motion) |
| Battery | `soc.js` (voltage → %), `battery.js`, `health.js`, `calc.js` |
| Rides | `trip.js`, `tripstats.js`, `savedtrips.js`, `rawlog.js` (CSV ride logs) |
| Screens | `index.html`, `dash.js`, `scene.js` (Pip and the meadow), `cat.js`, `more.js`, `features.js`, `settings.js` |
| Extras | `alerts.js`, `badges.js`, `backup.js`, `gmeter.js`, `sim.js` (demo mode) |
| Text | `locales/en.json`, `locales/fr.json`, `i18n.js` |
| Tools | `probe.html` (read-only Bluetooth probe), `connlog.js` (connection log), `flags.js` (test switches) |

Data stays on the phone (localStorage and IndexedDB). More → Backup exports and restores it as a file.

## The Android app (`android/`)

Kotlin, no third-party libraries.

- **`WebHost`** keeps one WebView for the whole process and loads the live site, so web updates reach the app
  without a new APK. Closing the screen doesn't stop the page.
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
| `android.yml` | changes in `android/` | builds the APK and publishes the `android-latest` release |
| `tests.yml` | every push and pull request | runs the test suite (`npm test`) |

Version numbers are kept in step in `package.json`, `web/version.json`, `web/state.js` and `web/sw.js`
(a test checks this).
