<img src="design/icon.png" width="96" alt="">

# TUNA

Accordatore per chitarra in pixel art, per Android e iOS. Funziona offline.

## Download

- **[Android (APK)](https://github.com/FabioTognaa/TUNA/actions/runs/52014280303/artifacts/17938061271)**
- **[iOS (IPA non firmato)](https://github.com/FabioTognaa/TUNA/actions/runs/52014280303/artifacts/17937962338)**
- [Tutte le build](https://github.com/FabioTognaa/TUNA/actions/workflows/build.yml), dalla più recente

Serve l'accesso a GitHub con un account che vede questo repository. I link diretti scadono il 2027-03-26.

**Android:** estrai lo zip e apri `TUNA.apk`. Se l'aggiornamento viene rifiutato, disinstalla prima la versione precedente.
**iOS:** estrai lo zip e firma l'IPA con [Sideloadly](https://sideloadly.io) o [AltStore](https://altstore.io). Con un Apple ID gratuito la firma dura 7 giorni.

## Uso

- Il pulsante in alto sceglie l'accordatura: E standard all'avvio, più altre 11 a passi di semitono.
- **AUTO** riconosce la corda; tocca una corda per fissarla.
- Porta il cursore al centro: `TENDI` se la nota è bassa, `ALLENTA` se è alta.

## Sviluppo

```sh
npm ci
npm run dev    # nel browser
npm test
npm run sync   # aggiorna i progetti android/ e ios/
```

Algoritmo e fonti: [docs/RICERCA.md](docs/RICERCA.md)
