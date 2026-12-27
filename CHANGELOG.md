# Changelog

## 2.3.0
- New repository layout: `web/` (the app), `android/`, `docs/`, `tests/`, with workflows for Pages, the Android
  build and the tests.
- Documentation: Bluetooth protocol, battery maths, architecture.
- Removed the temporary Bluetooth test page.

## 2.2.18
- More → Android app: download link for the Android app with background Bluetooth.

## 2.2.17
- Android app: keeps the Bluetooth link in a background service with a notification, reconnects when the
  scooter is switched on, lets it go when parked. The web app talks to it through `native.js`.

## 2.2.16
- More shows just the menu; each section opens as its own page with a back button.

## 2.2.15
- Speed read correctly while coasting (bit 2 of byte 13 was giving false 135 km/h readings).
- The battery gauge uses the measured battery capacity.

## 2.2.13 – 2.2.14
- Reliable connection on Android 10: animations and timers pause while connecting ("quiet mode"), and one
  automatic retry if the first subscription stalls.

## 2.2.0 – 2.2.12
- W9 support (forked from iX4 Custom): honest battery %, live range, full-charge check, ride logs.
- Battery health, charging tracker, saved trips, find my scooter, scooter info and service reminders.
- Pip's locker (badges and kits), Meadow design with day and night themes.
- W9 mode speed caps, locked and unlocked; connection log.
