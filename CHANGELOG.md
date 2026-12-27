# Changelog

## 2.9.2
- Fixed: after choosing a device that refuses the connection, the app kept looking for ever. It now gives up after
  20 seconds, says so, and shows the box to ask for a scooter. A scooter Kickwatt knows by name is still waited for.

## 2.9.1
- Fixed: after a first connection, tapping Connect with the scooter off seemed to do nothing for a minute. The "Looking for
  your scooter" card now appears at once.
- "Choose another scooter" is always offered next to Connect once a scooter has been used.

## 2.9.0
- A demo of each supported scooter, showing what the app shows and changes on it. Made up from its data format, not from
  a real ride.
- The list of supported scooters is in the app (More → Supported scooters), with how sure we are of each.
- When Kickwatt doesn't know a scooter, a box lets the rider ask for it. Only the brand and model they type are sent, to
  a Google Form, when they tap Send. Without internet the app says so and keeps what was typed.
- The connect screen and the intro remind new riders to close any other scooter app first.
- i10 and i10 Max: the password is kept only once the scooter accepts it, and only for that scooter.
- The project's address is now github.com/tolotolo10/Kickwatt. The Android app looks for updates at the new address;
  versions up to 2.8.1 may not hear about this one. Rides and settings are kept.
- After an unknown scooter, Connect opens the Bluetooth list again instead of trying the same one.

## 2.8.1
- The scooter can only be locked when it is standing still. Before, a tap on Lock worked below 20 km/h. Unlocking is
  unchanged.
- Android app: only the app's own pages can open inside it, and only they can ask for the location. Other links open in
  the browser.
- The update check ignores anything that isn't a version number.
- The Bluetooth probe page no longer loads fonts from Google, and can't contact any server.
- Releases: an APK is only published if it is signed with the app's own key, and its SHA-256 is in the release notes.
  Needs the new APK.

## 2.8.0
- Five more scooters: iScooter i10 Max and i10, KCQScooter, AOVO Pro M1 and its clones, and the original Xiaomi M365 with
  old firmware. **None was tried on a real scooter**; the README says how sure we are of each and what it shows.
- The i10 and i10 Max can switch the light, and change mode when stopped. The others are read only.
- The app recognises a scooter by its Bluetooth channels and hides what it can't show or change. An unknown scooter gets
  a clear message instead of endless attempts.
- Each kind of scooter keeps its own battery history, settings and tyres. Rides and records are common.
- Android app: the background service works with these scooters too. Needs the new APK.
- Nothing changes for the W9.

## 2.7.1
- Opening the app with the scooter or the phone's Bluetooth off no longer leaves a grey dashboard at "Connecting… 1/5".
  A card says what to switch on, and offers to choose another scooter, stop looking or try the demo. The app still
  connects by itself once the scooter answers. After a lost link the same card appears after a minute.
- The screen is no longer kept on while the app is only looking for the scooter.

## 2.7.0
- One app, two versions. The public version, which everyone now gets, keeps what a rider needs. The test version shows
  everything as before: tap the version number 7 times in More → Help, and use the switch there to go back.
- Only in the test version: riding profiles, custom profiles, Boost, motor warm-up, G-force, 0 → 45 timer, voltage, raw
  ride logs, layouts, simulation, CSV and JSON exports, controller codes. Everything already saved is kept.
- In the public version the double full-throttle Boost, the motor warm-up and the recording of new ride logs are off.
- More is shorter: charging is with the battery, service reminders are with the tyres, the connection log is in Help.
- New phones start without a saved trip. Phones already using the app keep theirs. Backups now include saved trips.
- Tyre pressure targets only appear for scooters known to have the tyres they are meant for.

## 2.6.0
- Fixed: every screen stayed blank, with "link.step" at the top, when the app was opened while the scooter was off. The
  pause of animations during the Bluetooth connection also froze the short fade that makes a screen appear.
- Android app: the screens are now inside the APK. It works without internet from the first launch, and a change to the
  website can't break it. Rides and settings are kept.
- Android app: a banner says when a new version is out, with a button to download it. Updates no longer arrive by
  themselves; the new APK is installed over the old one.

## 2.5.0
- Battery size: the app now works with packs other than the W9's. More → Battery has the voltage printed on the charger
  and the capacity on the label. Without a change there, a W9 keeps 48 V 14 Ah and all its figures stay the same.
- iX4: the battery counts as 15 Ah, the size it is sold with, instead of the W9's 14 Ah.

## 2.4.1
- Android 12 and newer: the scooter list was empty unless the Location permission was allowed. It no longer needs it.
  The list also says when it is searching, when nothing is found and when Android refuses the search.
- The demo can be left at any time: the **Stop demo** button at the top or the phone's back button. The tabs stay on
  screen during the demo.

## 2.4.0
- New look, with two themes: **Horizon** (a landscape that scrolls at your real speed) and **Signal** (big type, the
  screen filled to the battery level in the riding mode's colour). Each works by day and by night.
- Two new riders, the **Skater** and the **Bot**, replace the cat. They crouch with speed, lean back when braking and
  droop on a low battery. The unlocked kits now colour their gear.
- Theme, rider and day/night are changed from the palette button at the top, or More → Theme and rider, and are saved in
  backups.
- While riding, the speed takes over the screen and the tabs step aside. The low-battery alert moved to the bottom so it
  no longer covers the speed.
- New app icon. The headlight, mode and lock buttons only appear if the scooter supports them.
- Nothing changes in what is sent to the scooter or how the app connects.

## 2.3.2
- The app is now called Kickwatt (it was W9 Custom). Rides, settings and backups are unchanged, including backups
  made under the old name. The site address, the APK file name and the Android app ID stay the same, so installed
  apps keep updating.

## 2.3.1
- The W9 and iX4 Bluetooth code is now a "scooter driver", so other scooters can be added next to it. Nothing
  changes in what is sent to the scooter or how the app connects.
- Fixed: before the first connection, and in the demo, the app used the iX4's mode speeds instead of the W9's.
- README: list of supported and planned scooters, with how sure we are of each.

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
