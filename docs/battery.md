# How the battery numbers work

The W9's own battery percentage jumps around with load (it has shown anything from 11 % to 100 % within one
ride). The app works out its own number instead, on the W9 and the iX4.
The other scooters show the percentage they send. The code is in [`web/soc.js`](../web/soc.js),
[`web/battery.js`](../web/battery.js), [`web/telemetry.js`](../web/telemetry.js) and
[`web/health.js`](../web/health.js).

## The pack

13 cells in series (13S), 48 V nominal, labelled 14 Ah (672 Wh). Full is about 54.6 V (4.20 V per cell).

Those are the defaults for a W9. Another battery is set in More → Battery → Battery size, from the voltage printed on the
charger (4.2 V per cell, so it gives the number of cells) and the capacity on the label. The app can't work it out from
the scooter's voltage: 48 V is a half-empty 13-cell pack or a nearly flat 14-cell one. All the figures below follow it
(`web/pack.js`).

## Battery %

1. **At rest** (no current for a while), the pack voltage is divided by 13 and looked up on a lithium-ion
   resting-voltage curve: 3.40 V per cell ≈ 5 %, 3.63 V ≈ 20 %, 3.79 V ≈ 50 %, 4.00 V ≈ 80 %, 4.20 V = 100 %.
2. **While riding**, the voltage sags with load and means little, so the app counts amp-hours from the current
   instead and subtracts them from the last resting figure.
3. **Next time the scooter rests**, the voltage gives a fresh figure and the count starts again from there.

A ride the app didn't see costs nothing: the next resting reading catches up.

## Range

Range comes from the energy you actually use (Wh per km) and the energy left. While riding it uses your
recent pace (the last 1.5 km); when stopped it uses your long-term average. On the W9 that has been
20–24 Wh/km in practice.

## Battery health

- **Capacity**: measured from rides that use at least 20 % of the battery between two rests: the amp-hours
  counted, divided by the change in resting %. Compared with 14 Ah when new.
- **Charge cycles**: amp-hours used since the app was installed, divided by 14 Ah (one cycle per full pack's
  worth), plus an estimate from the odometer for the kilometres ridden before the app existed.
- **Internal resistance**: how far the voltage drops when you accelerate. It rises as the battery ages.

All of these are estimates (about ±10 %) that improve with every ride.

## Known open question

On several rides, the amp-hours counted and the change in resting voltage disagree by about 2×: the voltage
suggests a battery about half its labelled size. Either the pack really is smaller than the label, or the
scooter's current sensor reads low (its power figure would then read low too, since it is worked out from the
current). A plug-in wattmeter on the charger, charging from near-empty, will tell which: about 300–350 Wh going
in means a smaller pack; 600 Wh or more means the sensor reads low.
