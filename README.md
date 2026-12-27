<img src="design/icon.png" width="96" alt="">

# TUNA

Accordatore per chitarra in pixel art, per Android. Funziona offline.

## Download

- **[Android (APK)](https://github.com/FabioTognaa/TUNA/releases/latest/download/TUNA.apk)**
- [Tutte le release](https://github.com/FabioTognaa/TUNA/releases)
- [Tutte le build](https://github.com/FabioTognaa/TUNA/actions/workflows/build.yml), dalla più recente

**Android:** apri `TUNA.apk`. Se l'aggiornamento viene rifiutato, disinstalla prima la versione precedente.

## Uso

- Il pulsante in alto sceglie l'accordatura: E standard all'avvio, più altre 11 a passi di semitono.
- **AUTO** riconosce la corda; tocca una corda per fissarla.
- Porta il cursore al centro: `TENDI` se la nota è bassa, `ALLENTA` se è alta.

## Sviluppo

```sh
npm ci
npm run dev    # nel browser
npm test
npm run sync   # aggiorna il progetto android/
```

Algoritmo e fonti: [docs/RICERCA.md](docs/RICERCA.md)
