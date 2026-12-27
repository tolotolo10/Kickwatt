# W9 Custom

A Bluetooth dashboard for the **iScooter W9**, running in Chrome on Android. It is a fork of
[iX4 Custom](https://github.com/Niz0m/iscooter-ix4-custom) by Niz0m (MIT licence). The W9 uses the same controller and
the same Bluetooth frames as the iX4.

## What's in it

- **Honest battery %**: from the resting voltage, then amp-hours counted while riding (the scooter's own number shown underneath).
- **Battery health** like a laptop: capacity measured from your rides against 14 Ah when new, charge cycles, internal resistance trend.
- **Charging**: charge check after charging (real % from the resting voltage), charges spotted between rides, energy from the wall, cost per km.
- **Saved trips** (Football, Work, Gym…): each learns its real cost from your rides of the same distance. "Save my last ride as a
  trip" measures the distance for you. Tap the dashboard tile to switch trip.
- **Range at your current pace** while riding (last 1.5 km), long-term average when stopped.
- **Find my scooter**: your phone's position is saved when the Bluetooth link drops or you disconnect; open it in Maps.
- **Scooter info and service reminders**: controller and dashboard, version codes, region, speed limits, brakes every 300 km,
  bolts and folding latch every 500 km.
- **Pip's locker**: 16 badges and 6 kits for Pip (away at 50 km, third at 150 km, keeper at 300 km, night with the Night rider
  badge, gold at 1000 km). Original kits in plain colours, no club crest or name.
- **Meadow look, day and night**, with Pip the cat riding at your real speed on the dashboard.
- **Ride logs** recorded automatically (CSV export), an optional speed limiter, and `probe.html`, the read-only
  Bluetooth probe, as a backup. (The 25↔45 km/h unlock is the scooter's own: hold the brake and press power 5 times.
  Above 25 km/h is for private ground only in France.)
- **Android app with background Bluetooth** (see below).

## Put it online (GitHub Pages, free)

1. On github.com create a **public** repository `w9-custom`.
2. Click **uploading an existing file**. Drag in **everything inside** this folder (all files and folders, not the folder
   itself). Click **Commit changes**.
3. **Settings → Pages** → Source **Deploy from a branch**, Branch **main**, folder **/ (root)** → **Save**.
4. After 1–2 minutes it is at `https://YOUR-USERNAME.github.io/w9-custom/`. Later updates: upload the new files the same
   way; the installed app updates itself the next time you open it with network.

## Android app (background Bluetooth)

A web page loses Bluetooth as soon as it leaves the screen. The Android app in [`android/`](android/) runs the same
screens but holds the link in a background service, with a small notification:

- keeps recording with the **screen locked or the app closed**;
- **reconnects by itself** when you switch the scooter on (checks every 5 s with the app open, every 30 s to 3 min in
  the background);
- after 5 minutes parked with the app in the background it **lets the scooter go** so it can switch itself off;
- ride logs and backups save straight to the phone's **Downloads** folder.

**Download:** [w9-custom.apk](https://github.com/tolotolo10/w9-custom/releases/download/android-latest/w9-custom.apk)
(also in the web app under More → Android app). Open it on the phone and allow installing from that source. The app
keeps its own storage, so move your data once: More → Backup in Chrome, then restore that file in the app.

Every change to `android/` is built by GitHub Actions (`.github/workflows/android.yml`) and published as the
`android-latest` release. The screens themselves load from this site, so web updates reach the app without a new APK.

## On the phone

Open the address in **Chrome on Android**, then menu ⋮ → **Install app**. Turn on Bluetooth and allow location (for Find my
scooter and ride tracks), switch the scooter on, close the Voltix app, tap **Connect** and choose **W9**.
