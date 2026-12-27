# Kickwatt

[![Tests](https://github.com/tolotolo10/w9-custom/actions/workflows/tests.yml/badge.svg)](https://github.com/tolotolo10/w9-custom/actions/workflows/tests.yml)
[![Web app](https://github.com/tolotolo10/w9-custom/actions/workflows/pages.yml/badge.svg)](https://tolotolo10.github.io/w9-custom/)
[![Android app](https://github.com/tolotolo10/w9-custom/actions/workflows/android.yml/badge.svg)](https://github.com/tolotolo10/w9-custom/releases/tag/android-latest)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)

**A Bluetooth companion app for the iScooter W9 electric scooter**, made to replace the official Voltix app, with
untested support for [a few other scooters](#supported-scooters).
It shows a battery percentage you can trust, how far you can really go, and a record of every ride. It runs in
Chrome on Android, or as an Android app that keeps recording with the screen locked.

<p align="center">
  <img src="docs/screenshots/horizon-day.png" width="200" alt="Horizon theme by day, with the Skater">
  <img src="docs/screenshots/horizon-night.png" width="200" alt="Horizon theme by night, with the Bot">
  <img src="docs/screenshots/signal.png" width="200" alt="Signal theme, parked">
  <img src="docs/screenshots/themes.png" width="200" alt="Choosing the theme and the rider">
</p>

## Why

The W9's own battery reading swings with every acceleration: it has shown anything between 11 % and 100 % on a
single ride. That makes it useless for the one question that matters: *can I get there and back?* Kickwatt
reads the scooter's raw voltage and current over Bluetooth and works the answer out properly.

## Features

**Battery and range**
- **Honest battery %**: from the resting voltage, then amp-hours counted while riding ([how it works](docs/battery.md)).
  The scooter's own number is shown underneath for comparison.
- **Range** at your current pace while riding, long-term average when stopped.
- **Saved trips** (Football & back, Work, Gym…): each learns its real cost from your rides, and the dashboard
  tells you how many round trips are left before your reserve.
- **Battery health** like a laptop's: capacity measured from your rides, charge cycles, internal resistance trend.
- **Charging tracker**: a charge check after charging, charges spotted between rides, energy from the wall and
  cost per km.

**Riding**
- Live dashboard: speed, mode, maximum speed, with a rider on screen moving at your real speed.
- Controls: headlight, mode, lock, cruise control, optional speed limiter.
- **Records**: top speed over all rides.
- **Alerts**: low battery, over-speed.

**Everything else**
- **Find my scooter**: your phone's position is saved when the link drops or you disconnect.
- **Scooter info and service reminders**: firmware and region codes, speed limits, brakes every 300 km, bolts and
  folding latch every 500 km, tyre pressure.
- **Two themes**: Horizon (a landscape that scrolls as you ride) and Signal (big type, the screen filled to your
  battery level in the colour of the riding mode). Two riders, the Skater and the Bot. Switch any time with the
  palette button at the top.
- **A test version** inside the same app: tap the version number 7 times (More → Help). It adds riding profiles, Boost,
  motor warm-up, the G-force meter, the 0 → 45 timer, raw Bluetooth ride logs, more readings and more layouts.
- **Badges and kits**: 16 badges and 6 kits for your rider to unlock as you ride.
- Day and night, or automatic, English and French, metric and imperial.
- Works offline. Your data stays on your phone; backup and restore as a file.

## Supported scooters

**Only the W9 has been tested on a real scooter with this app.** The others were added from published information and
checked with example data and simulated scooters. The list says how sure we are of each one.

| Scooter | How sure we are | What the app shows | What it can change |
|---|---|---|---|
| iScooter W9 | **Tested** on a real W9 | Everything | Light, mode, lock, cruise control, speed limiter |
| iScooter iX4 | **Very likely.** Same controller and Bluetooth frames, and the app this one is forked from was made for it | Everything | Same as the W9 |
| iScooter i10 Max | **Should work, not tested.** Two published projects agree on its format | Speed, battery, mode, light, total distance | Light; mode when stopped |
| iScooter i10 | **May work, not tested.** Assumed to speak like the i10 Max | Same as the i10 Max | Same as the i10 Max |
| Scooters that appear as "KCQScooter" in Bluetooth | **Should work, not tested** | Speed, battery, gear, light, distance, faults | Nothing |
| AOVO Pro M1 and its clones | **Should work, not tested** | Speed, battery, distance, temperature | Nothing |
| Xiaomi M365 (the original) | **Only with old firmware, not tested.** Newer firmware encrypts the connection | Speed, battery, voltage, power, distance, temperatures, error code | Nothing |

- Locking, cruise control and speed limits are left out on the untested scooters, because a wrong command could be
  unsafe.
- The i10 and i10 Max ask for a password. The app tries the factory one (000000), then asks you for yours.
- Range is an estimate that depends on the battery size. Check it in More → Battery.

Scooters that aren't listed are not supported.

## Get the app

### Android app (recommended)

Keeps the Bluetooth link in the background with a small notification: rides keep recording with the screen locked
or the app closed. It reconnects by itself when you switch the scooter on, and lets the scooter go when it's parked
so it can switch itself off.

1. Download **[w9-custom.apk](https://github.com/tolotolo10/w9-custom/releases/download/android-latest/w9-custom.apk)**
   on your phone and open it. Allow installing from that source when Android asks.
2. Tap **Connect** and choose your scooter. Allow Bluetooth (and location, on Android 11 and older).
3. The first time you connect, allow the app to ignore battery optimisation, so Android doesn't stop it in the
   background.

Android 8.0 or newer. Details: [android/README.md](android/README.md).

### Web app

Open **<https://tolotolo10.github.io/w9-custom/>** in Chrome on Android, then ⋮ → **Install app**. It works the
same, but only records while it's open on screen (a browser limitation).

Moving from the web app to the Android app? Save a backup in the web app (More → Backup) and restore it in the
Android app: the two keep separate storage.

### First connection

Switch the scooter on, close the Voltix app if it's open (only one app can connect at a time), tap **Connect** and
pick **W9**. If it hangs, More → Scooter info has a connection log.

## How it works

The scooter streams two reports over Bluetooth Low Energy about every 0.6 s: a status frame (speed, mode, lights,
brake) and a motor frame (voltage, current, power, trip, odometer, temperature). The app decodes them, keeps its
own battery and energy accounting, and sends only the same commands the official app sends.

- [docs/protocol.md](docs/protocol.md): the W9's Bluetooth protocol, frame by frame
- [docs/battery.md](docs/battery.md): battery %, range and health
- [docs/architecture.md](docs/architecture.md): how the web app and the Android app fit together, and what a scooter
  driver is

## Project structure

```
w9-custom/
├── web/                 The app (static files, no build step), published to GitHub Pages
│   ├── index.html       Screens
│   ├── *.js             ES modules: Bluetooth, telemetry, battery, trips, UI
│   ├── locales/         English and French text
│   ├── icons/ fonts/    Assets
│   ├── sw.js            Offline cache
│   └── probe.html       Read-only Bluetooth probe (diagnostics)
├── android/             Android app: native shell with background Bluetooth (Kotlin)
├── tests/               Test suite (Node's built-in test runner), with a real ride log as fixture
├── docs/                Protocol, battery maths, architecture, screenshots
└── .github/workflows/   Pages deploy, Android build, tests
```

## Development

Requirements: Node 22+ for the tests, Python 3 (or any static server) to run it locally.

```sh
npm start        # serves web/ on http://localhost:8080
npm test         # runs the test suite
```

Web Bluetooth needs Chrome and a secure origin; `localhost` counts. Without a scooter, use More → Simulation
(demo mode).

**Releasing**: bump the version in `package.json`, `web/version.json`, `web/state.js` and `web/sw.js` (a test
checks they match) and add a line to [CHANGELOG.md](CHANGELOG.md). Pushing to `main` publishes the web app; it also builds
a new APK, because the screens are inside it. The Android app tells its riders when a newer version is out. A pull
request builds an APK too, to try before merging (see [android/README.md](android/README.md)).

## Safety and legal

- In France (and much of Europe), e-scooters are limited to **25 km/h on public roads**. The 25 ↔ 45 km/h unlock is
  a feature of the scooter itself (hold the brake and press power 5 times), not of this app. Use anything above
  25 km/h on private ground only.
- The app only sends commands that the official app sends, and never writes firmware or settings beyond those.
- Use at your own risk. This is an independent project, not affiliated with or endorsed by iScooter or the makers
  of the Voltix app.

## Credits and licence

Forked from [iX4 Custom](https://github.com/Niz0m/iscooter-ix4-custom) by Niz0m: the W9 shares the iX4's controller
and Bluetooth frames. Released under the [MIT licence](LICENSE).

The other scooters' Bluetooth formats come from the work of [ESCive](https://github.com/johan-perso/escive) by Johan
(i10 Max), [faovo-app](https://github.com/AlexIII/faovo-app) by AlexIII (AOVO clones) and
[kcq-scooter-ble](https://github.com/vindeckyy/kcq-scooter-ble) by vindeckyy (KCQScooter), all MIT, and from public notes
on the Xiaomi M365.
