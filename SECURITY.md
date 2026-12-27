# Security

## Reporting a problem

Please don't describe a security flaw in a public issue. Use **Security → Report a vulnerability** on this repository's
page, which only the maintainer can read. If that button isn't there, open an issue that only says you have a security
report, without details.

## Getting the real app

Only install the APK from [this repository's releases](https://github.com/tolotolo10/w9-custom/releases/tag/android-latest).
It is signed with a certificate whose SHA-256 is:

```
85d56644d1d70ebced4cb751ce6a664e583748cd80bf412bd5f406c955119c55
```

`apksigner verify --print-certs w9-custom.apk` shows it. Android refuses an update signed with another key.

## What the app does with your data

- Rides, routes, settings and battery history stay on the phone. There is no account and no analytics.
- It contacts GitHub to see whether there is a new version, and Open-Meteo for the temperature if you turn that on, with
  your position rounded to about 1 km. "Open in Maps" gives the scooter's saved position to Google Maps.
- A backup file is not encrypted and contains your routes. Be careful who you send it to.
