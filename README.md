<p align="center">
  <img src="design/icon.png" width="96" alt="TUNA logo">
</p>

<p align="center">
  <img src="design/screenshot.jpg" width="260" alt="TUNA tuning the fourth string, D">
</p>

# TUNA

I recently resumed playing guitar, so I developed with Claude this minimal tuner, only for Android devices.
It basically allows the user to tune to any semithone you prefer.

### Disclaimer
This app has been designed only for my personal use, so you wont't fin any other tuner than the 6-string guitar one, or any other useless stuff like ads or weird courses...

## Download
- **[Android (APK)](https://github.com/FabioTognaa/TUNA/releases/latest/download/TUNA.apk)**
- [All releases](https://github.com/FabioTognaa/TUNA/releases)
- [All builds](https://github.com/FabioTognaa/TUNA/actions/workflows/build.yml), from most recently

**Android:** open `TUNA.apk`. If the update is refused, then unistall the previous version firsr.

## Development

```sh
npm ci
npm run dev    # nel browser
npm test
npm run sync   # aggiorna il progetto android/
```

Algorithm  and resources: [docs/RICERCA.md](docs/RICERCA.md)
