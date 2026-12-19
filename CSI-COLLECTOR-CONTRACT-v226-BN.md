# WIFI-SENSE APEX v226.0.1 — CSI Collector Interface

The bridge is an authenticated local ingestion endpoint, not a CSI extractor.

## Request

`POST http://127.0.0.1:8766/api/csi`

Headers:
- `Content-Type: application/json`
- `X-Bridge-Token: <ephemeral key printed by RUN-WIFI-SENSE-APEX.bat>`

Body:

```json
{
  "source": "compatible-adapter-collector",
  "timestamp": 1797680000000,
  "amplitude": [0.93, 1.01, 0.98, 1.07, 1.11, 0.96]
}
```

`timestamp` is Unix epoch milliseconds. `amplitude` must contain 4 to 512 finite numbers and represents one packet's selected CSI subcarrier amplitudes. Keep the collector local; do not forward raw CSI or the pairing key to third-party servers.

## Read API

- `GET /health`: unauthenticated service health only.
- `GET /api/status`: authenticated WLAN metadata and CSI readiness.
- `GET /api/csi/recent?after=<sequence>`: authenticated buffered samples after the last seen sequence.

All authenticated requests require `X-Bridge-Token`. The bridge binds only to `127.0.0.1` by default, uses a per-launch random pairing key, and retains up to 300 recent packets in process memory. A CSI stream is marked fresh only when its newest timestamp is no more than 12 seconds old. Restarting the bridge clears packet history and rotates the key.

## Measurement limitations

Amplitude-only feature variation is not a validated human activity classifier. A deployed research collector should preserve its chipset/firmware identity, sampling rate, subcarrier layout, calibration metadata, packet timestamps and validation dataset. Do not infer human occupancy from RSSI or channel information alone.
