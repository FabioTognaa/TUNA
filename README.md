# TUNA

Accordatore per chitarra per Android e iOS: minimale, in pixel art anni '80.

![icona](design/icon.png)

- Parte sempre in **E standard**. Il pulsante in alto apre le altre 11 accordature standard, a passi di semitono da F# (+2) a G (-9).
- **AUTO** riconosce da solo la corda suonata. Per fissarne una basta toccarla; un secondo tocco, o AUTO, torna al rilevamento automatico.
- La scala mostra in tempo reale la distanza dalla nota, un pixel per cent, da -50 a +50. `TENDI` = nota bassa, `ALLENTA` = nota alta.
- Il bordo diventa verde quando la corda resta entro ±2 cent per un quarto di secondo.
- L'audio viene analizzato sul telefono: non è registrato né inviato.

## Installazione

Ogni push compila le due app: GitHub → **Actions** → ultima esecuzione di *build* → **Artifacts**.

**Android** — scarica `TUNA-android`, estrai `TUNA.apk` e aprilo sul telefono, consentendo l'installazione da origini sconosciute. Ogni build della CI è firmata con una chiave di debug diversa: per aggiornare, disinstalla prima la versione precedente.

**iOS** — Apple non permette di installare app non firmate. `TUNA-ios` contiene un IPA senza firma, da firmare in uno di questi modi:

- con [Sideloadly](https://sideloadly.io) o [AltStore](https://altstore.io) e un Apple ID gratuito (la firma scade dopo 7 giorni e va rinnovata);
- con un Mac: `npm ci && npm run sync && npx cap open ios`, scegli il tuo team in *Signing & Capabilities* e premi Run;
- con un account Apple Developer a pagamento, per TestFlight o App Store.

## Sviluppo

```sh
npm ci
npm run dev    # nel browser
npm test       # accuratezza su tutte le 72 corde
npm run sync   # build e copia nei progetti android/ e ios/
```

| Percorso | Contenuto |
| --- | --- |
| `src/dsp/pitch.ts` | stima della frequenza |
| `src/dsp/tracker.ts` | scelta della corda, stabilizzazione, stato "accordata" |
| `src/audio/mic.ts` | microfono: plugin nativo su telefono, Web Audio nel browser |
| `MicPlugin.java`, `MicPlugin.swift` | cattura audio senza filtri per la voce |
| `design/icon.html` | modello 3D dell'icona |

Le scelte dell'algoritmo e le fonti sono in [docs/RICERCA.md](docs/RICERCA.md).
