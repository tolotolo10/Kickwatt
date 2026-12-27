# Kickwatt for Android

A small native shell around the Kickwatt web app. It holds the same screens (`../web`) inside the APK and keeps the Bluetooth link to the
scooter in a background service (with a notification), so rides keep recording with the screen locked or the app
closed. How it fits together: [docs/architecture.md](../docs/architecture.md).

**Download:** [w9-custom.apk](https://github.com/tolotolo10/w9-custom/releases/download/android-latest/w9-custom.apk)

## Layout

| File | What it does |
|---|---|
| `MainActivity.kt` | The screen: shows the shared web view, permissions, file picker, back button |
| `WebHost.kt` | One web view for the whole process, serving the screens from the APK; keeps running off screen |
| `Bridge.kt` | What the page can call (`window.W9Native`): pick, connect, read, write, save files |
| `ScooterService.kt` | Foreground service holding the Bluetooth link: connect, reconnect, rest and wake rules |
| `Picker.kt` | The "Choose your scooter" Bluetooth list |
| `App.kt` | Saved scooter and settings |

Requires Android 8.0 or newer. Built with AGP 8.5, Kotlin 1.9, compile/target SDK 34. No third-party libraries.

## Building

GitHub Actions builds it on every change in this folder or in `web/` (`.github/workflows/android.yml`) and publishes
the APK as the `android-latest` release. A pull request builds it too, without publishing it: the APK is under
**Artifacts** on the build's page, to try a change before merging it.

Locally, with the Android SDK and Gradle 8.9 installed:

```sh
cd android
gradle assembleRelease
```

### Signing

Every build must be signed with the same key to install over the previous version. Set two repository secrets:
`W9_KEYSTORE_B64` (the keystore, base64-encoded) and `W9_KEYSTORE_PASS` (its password; key alias `w9`). Without
them, the build is signed with a temporary key and updates need an uninstall first (back up your data in the app
before that). Such a build is never published: the release step checks the certificate against `CERT` in
`.github/workflows/android.yml`. Publishing a fork under your own key? Put your certificate's SHA-256 there.
