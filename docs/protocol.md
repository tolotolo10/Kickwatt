# iScooter W9 Bluetooth protocol

What the app knows about the W9's Bluetooth Low Energy protocol, worked out from real ride logs and the
official Voltix app. The W9 uses the same controller (XF13) and dashboard (XF03) as the iScooter iX4, and the
frames are identical. The code that implements this is [`web/protocol.js`](../web/protocol.js).

## Connection

| Service | Characteristic | Use |
|---|---|---|
| `0xFF60` | `0xFF61` | Notifications: everything the scooter sends |
| `0xFF60` | `0xFF62` | Write (without response): commands from the phone |
| `0xFF20` | `0xFF21`, `0xFF22` | Readable info, read once at connection |

The scooter advertises as `W9…`. Its Bluetooth chip stays powered while the scooter is off: it still accepts a
connection, but sends no data until the scooter is switched on.

On connection the official app sends a short hello (`41 02 00`, then `30 02 01`) and a heartbeat every second
(`10 01`). The scooter answers each heartbeat with `10 05`.

## Frame format

```
1A A1 | CMD | TYPE | LEN | DATA (LEN bytes) | CRC lo | CRC hi | 1F F1
```

- **CRC**: CRC-16/MODBUS (init `0xFFFF`, polynomial `0xA001`) over `CMD` to the end of `DATA`. Some frames from
  the scooter leave the last two data bytes out of the CRC; the parser accepts both.
- **TYPE** `0x03` marks the periodic reports, `0x02` a command, `0x01` a read request.
- Index numbers below count from the start of the frame (byte 0 = `1A`).

## Periodic reports

### `CMD 0x20`: status (about every 0.6 s)

| Byte | Meaning |
|---|---|
| 5 | Light mask: `0x10` headlight, `0x08` rear light, `0x01` mood light (`0x18` = lights on) |
| 6 | `0x08` brake pulled, `0x20` locked |
| 8 | The scooter's own battery %: unreliable, it swings with load |
| 9 | Speed, low byte (0.1 km/h) |
| 12 | Maximum speed setting (km/h) |
| 13 | Bits 0–1: speed high bits. Bit 2 (`0x04`): coasting flag |
| 15 | Bits 0–1: mode (0 Walk, 1 Eco, 2 Race, 3 Sport). `0x10`: locked |
| 16 | `0x40` cruise control, `0x80` kick-start |
| 17–22 | Firmware and region codes (comm, dash, controller, region, dash ID, controller ID) |

**Speed** = `(byte9 | (byte13 & 0x03) << 8) / 10` km/h. Byte 13 must be masked: when coasting, bit 2 is set,
and reading the whole byte gives impossible speeds (about 135 km/h).

### `CMD 0x21`: motor and battery (about every 0.6 s)

| Bytes | Meaning |
|---|---|
| 5–6 | Power, signed, 0.1 W |
| 7–8 | Pack voltage, 0.01 V |
| 9–10 | Current, signed, 0.01 A |
| 11–12 | Trip distance, 0.1 km |
| 13–14 | Odometer, km |
| 19 | Motor/controller temperature, °C |

The **voltage only updates about every 13 s** on the W9, while current and power update with every frame.

## Commands (phone → scooter)

The app only ever sends frames seen from the official app (a whitelist in `CMD`):

| Command | Frame (CMD TYPE DATA) | Notes |
|---|---|---|
| Max speed | `36 02 kmh` | 1–45; only Sport follows it |
| Mode | `35 02 m 00` | m = 0–3 |
| Cruise | `38 02 05 03` / `00 03` | on / off |
| Kick-start | `39 02 01 00` / `00 00` | on / off |
| Headlight | `33 02 00 FA 00 00 00 00` / all zero | on / off |
| Lock | `32 02 02` / `00` | temporary lock only |
| Heartbeat | `10 01` | every second |
| Read limits | `62 01` | reply `62 04 min max` |

**Speed limits**: the reply to `62 01` is `0A 2D` (10–45 km/h) when the scooter is unlocked and `06 19`
(6–25 km/h) when locked. The unlock itself is done on the scooter, not over Bluetooth: hold the brake and press
the power button 5 times (it toggles 25 ↔ 45 km/h).

## Mode speed caps (measured, rear wheel lifted)

| | Walk | Eco | Race | Sport |
|---|---|---|---|---|
| Locked (25 km/h) | 5 | 10 | 15 | 25 |
| Unlocked (45 km/h) | 10 | 20 | 30 | 45 |

## Scooter settings menu

Hold Power + Horn for 3 s on the dashboard: **P1** zero-start (0 = throttle works from standstill; 1 = kick-start
needed), **P2** cruise control, **P4** odometer. There is no P3.
