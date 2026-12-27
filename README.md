# Kickwatt

[![Latest APK](https://img.shields.io/badge/download-Android%20APK-176B4D.svg)](https://github.com/tolotolo10/w9-custom/releases/download/android-latest/w9-custom.apk)
[![Tests](https://github.com/tolotolo10/w9-custom/actions/workflows/tests.yml/badge.svg)](https://github.com/tolotolo10/w9-custom/actions/workflows/tests.yml)
[![Android app](https://github.com/tolotolo10/w9-custom/actions/workflows/android.yml/badge.svg)](https://github.com/tolotolo10/w9-custom/actions/workflows/android.yml)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)

**A free, open-source Android app for electric scooters.** It connects over Bluetooth and shows your speed, a battery
level you can plan around, how far you can still go, and a history of your rides. No account, no ads, and your rides
stay on your phone.

**Its biggest strength is the battery reading.** On the iScooter W9 and iX4, it replaces the scooter's jumpy percentage
with a steadier one it works out itself. [See how, and its limits](#a-battery-level-you-can-plan-around).

**Does it work with yours? [Check the list of supported scooters](#supported-scooters)** before you install.

**[Download the Android app](https://github.com/tolotolo10/w9-custom/releases/download/android-latest/w9-custom.apk)**
(Android 8.0 or newer) · [How to install it](#install)

<p align="center">
  <img src="docs/screenshots/horizon-day.png" width="200" alt="Dashboard by day: speed, battery and estimated range">
  <img src="docs/screenshots/horizon-night.png" width="200" alt="The same dashboard at night, with the Bot as rider">
  <img src="docs/screenshots/signal.png" width="200" alt="Signal theme, parked: how many round trips the battery has left">
  <img src="docs/screenshots/themes.png" width="200" alt="Choosing the theme and the rider">
</p>
<p align="center"><sub>Screenshots from the app's demo ride.</sub></p>

## Supported scooters

**Only the iScooter W9 has been tested on a real scooter.** Support for the others was built from published information
and checked with example data and simulated scooters, so the list says how sure we are of each one.

| Scooter | How sure we are | Battery % | What else it shows | What it can change |
|---|---|---|---|---|
| iScooter W9 | **Tested** on a real W9 | Worked out by Kickwatt | Everything | Light, mode, lock, cruise control, speed limiter |
| iScooter iX4 | **Very likely.** Same controller and Bluetooth frames, and the app this one is forked from was made for it | Worked out by Kickwatt | Everything | Same as the W9 |
| iScooter i10 Max | **Should work, not tested.** Two published projects agree on its format | The scooter's own | Speed, mode, light, total distance | Light; mode when stopped |
| iScooter i10 | **May work, not tested.** Assumed to speak like the i10 Max | The scooter's own | Same as the i10 Max | Same as the i10 Max |
| Scooters that appear as "KCQScooter" in Bluetooth | **Should work, not tested** | The scooter's own | Speed, gear, light, distance, faults | Nothing |
| AOVO Pro M1 and its clones | **Should work, not tested** | The scooter's own | Speed, distance, temperature | Nothing |
| Xiaomi M365 (the original) | **Only with old firmware, not tested.** Newer firmware encrypts the connection | The scooter's own | Speed, voltage, power, distance, temperatures, error code | Nothing |

Scooters that aren't listed are not supported.

- Locking, cruise control and speed limits are left out on the untested scooters below the iX4, because a wrong command
  could be unsafe.
- The i10 and i10 Max ask for a password. The app tries the factory one (000000), then asks you for yours.

## A battery level you can plan around

Kickwatt started because the W9's own battery percentage can't be trusted. The scooter works it out from the voltage at
that instant, which drops every time you accelerate, so the number jumps around and can't tell you whether you will get
home.

**On the W9 and iX4, Kickwatt doesn't use that number. It works out its own:**

1. When the scooter is resting, the voltage means something, so the app reads the battery level from it.
2. While you ride, it counts the current drawn from the battery, so hills and acceleration don't make the number jump.
3. At the next long enough stop, it checks itself against the resting voltage again.

In a [short recorded W9 ride](tests/fixtures/w9-first-ride.csv), the scooter's number moved between 66 % and 71 %, while
the resting voltage pointed to a battery only about 20 % full. Kickwatt's stayed within 2 points for the whole recording.

**What to know before relying on it:**
- It is still an estimate. The voltage method is good to about 5 to 10 points, and it hasn't been checked against a
  measuring instrument. [Battery details and an open question](docs/battery.md)
- On the other scooters, Kickwatt shows the percentage the scooter sends, so it is only as good as the scooter's own.
- Range depends on the size of your battery. If yours isn't the original one, set it in More → Battery.

## What you get

What appears depends on what your scooter sends: the W9 and iX4 have everything below.

- **Range** from your battery, your recent riding and the temperature.
- **Saved trips** such as work or the gym: see how many round trips you have left before your reserve.
- **Ride history** with speed and battery curves, and your top speed.
- **Battery health** and charging: estimated capacity, charge cycles and cost per km (W9 and iX4).
- **Controls**: headlight, mode, lock, cruise control and a speed limiter, where the list above says so.
- **Alerts** for low battery and over-speed, plus tyre and service reminders.
- **Find my scooter**: the place where your phone last had it connected.
- **Two themes and two riders**, day and night, with badges and kits to unlock as you ride.
- English and French, km/h or mph. Works offline; back up and restore your data as a file.

## Install

1. On your phone, download
   **[w9-custom.apk](https://github.com/tolotolo10/w9-custom/releases/download/android-latest/w9-custom.apk)** and open
   it. (The file keeps the project's first name; the app is Kickwatt.) Allow installing from that source when Android
   asks. It isn't on Google Play.
2. Switch the scooter on, and close its official app if it's open: only one app can connect at a time.
3. Tap **Connect** and choose your scooter. Allow Bluetooth and location: some phones hide scooters from the list
   without location.
4. The first time you connect, let the app ignore battery optimisation, so Android doesn't stop it in the background.

Rides keep recording with the screen locked, with a small notification while connected. The app tells you when a new
version is out; install it over the old one to keep your rides.

No scooter nearby? Tap **Try the demo**. If connecting fails, More → Help has a connection log.

## Safety and legal

- The app only sends commands that the scooter's official app sends, and never writes firmware.
- Follow your local speed limits. In France and much of Europe, e-scooters are limited to **25 km/h on public roads**.
- Use it at your own risk. This is an independent project, not affiliated with or endorsed by iScooter, Xiaomi, AOVO or
  any other scooter maker.

---

## How it works

The scooter sends its readings over Bluetooth Low Energy, and the app decodes them on the phone. Each family of scooters
has its own driver, a file that describes how it speaks, so the rest of the app is the same for all of them. The Android
app holds the screens and a background service that keeps the Bluetooth link.

- [docs/protocol.md](docs/protocol.md): the W9's Bluetooth protocol, frame by frame
- [docs/battery.md](docs/battery.md): battery %, range and health on the W9 and iX4
- [docs/architecture.md](docs/architecture.md): how the web app and the Android app fit together, and what a scooter
  driver is

## Project structure

```
w9-custom/
├── web/                 The screens and logic (static files, no build step)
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

Connecting from a computer needs Chrome, on `localhost`. Without a scooter, tap **Try the demo**.

**Test version**: tap the version number 7 times (More → Help) to show the extra tools: riding profiles, Boost, motor
warm-up, the G-force meter, the 0 → 45 timer, raw Bluetooth ride logs and more readings.

**Releasing**: bump the version in `package.json`, `web/version.json`, `web/state.js` and `web/sw.js` (a test
checks they match) and add a line to [CHANGELOG.md](CHANGELOG.md). Pushing to `main` publishes the web app; it also builds
a new APK, because the screens are inside it. The Android app tells its riders when a newer version is out. A pull
request builds an APK too, to try before merging (see [android/README.md](android/README.md)).

## Credits and licence

Kickwatt is forked from [iX4 Custom](https://github.com/Niz0m/iscooter-ix4-custom) by Niz0m, which made the W9 and iX4
support possible. Released under the [MIT licence](LICENSE).

The other scooters' Bluetooth formats come from the work of [ESCive](https://github.com/johan-perso/escive) by Johan
(i10 Max), [faovo-app](https://github.com/AlexIII/faovo-app) by AlexIII (AOVO clones) and
[kcq-scooter-ble](https://github.com/vindeckyy/kcq-scooter-ble) by vindeckyy (KCQScooter), all MIT, and from public notes
on the Xiaomi M365.
