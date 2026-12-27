# Ricerca: come misurare l'intonazione di una corda

## Risultato

TUNA combina due metodi: un'autocorrelazione normalizzata trova la nota senza errori d'ottava, poi la fase delle prime armoniche ne misura la frequenza esatta, correggendo la rigidità della corda.

Errore peggiore di ogni singola lettura, su corde sintetiche: 72 corde (12 accordature × 6), ognuna scordata in modo diverso. Riproducibile con `npm test`.

| Condizione | Errore massimo |
| --- | --- |
| Segnale pulito, 48 kHz | 0,08 cent |
| Segnale pulito, 44,1 kHz | 0,09 cent |
| Fondamentale quasi assente (3%) | 0,15 cent |
| Seconda armonica dominante | 0,25 cent |
| Seconda armonica 30 dB sopra la fondamentale | 0,61 cent |
| Suono debole | 0,28 cent |
| Corde molto rigide (B = 3·10⁻⁴) | 0,35 cent |
| Rumore a -25 dB | 1,01 cent |

**Limite:** sono segnali generati al computer. Non sostituiscono una prova con chitarre e telefoni veri.

## Cosa dicono le fonti

### Lette nel testo del paper

**YIN** — de Cheveigné e Kawahara, *JASA* 111(4), 2002 ([PDF](https://cagnazzo.wp.imt.fr/files/2013/05/2002_JASA_YIN.pdf); lette la descrizione del metodo e parte della valutazione)
- L'autocorrelazione semplice sbaglia nel 10% dei casi (parlato). La funzione differenza scende all'1,95%, l'algoritmo completo allo 0,50%.
- Scegliere il *primo* minimo sotto una soglia, non il più profondo, evita gli errori d'ottava verso il basso.
- L'interpolazione parabolica è precisa se il segnale non ha forti componenti sopra un quarto della frequenza di campionamento, e va fatta sulla funzione non normalizzata per evitare un piccolo bias.
- Gli autori avvertono che sulla musica YIN è stato valutato solo in modo informale.

**Modello fisico delle corde** — Hjerrild, Willemsen e Christensen, *WASPAA* 2019 ([PDF](https://vbn.aau.dk/ws/portalfiles/portal/307980405/WASPAA19_paper.pdf); lette introduzione e modello)
- Le armoniche di una corda rigida non sono multipli esatti: `f_m = m · f0 · √(1 + B·m²)`.
- L'ampiezza delle armoniche dipende dal punto in cui si pizzica: qualcuna può quasi sparire.

**SwiftF0** — Nieradzik, 2025 ([arXiv:2508.18440](https://arxiv.org/abs/2508.18440); letti risultati e parti del metodo)
- Con rumore a 10 dB la rete supera i metodi classici (media armonica 91,8% contro 80,0% di pYIN), ma la metrica principale considera giusto un errore fino a 50 cent.
- Lavora da 46,9 Hz con bin di circa 33 cent. Un metodo classico come Praat è circa 19 volte più veloce.

**Accordatore multipiattaforma** — Lu, Li e Ming, University of Rochester, 2017 ([PDF](https://hajim.rochester.edu/ece/sites/zduan/teaching/ece472/projects/2017/YangLu_AnzhiLi_YimingZhao_paper.pdf); progetto studentesco, letto quasi per intero)
- Usa il picco massimo della FFT e accetta 2 Hz di errore, che sul Mi basso sono circa 42 cent. In ambienti rumorosi non funzionava.

### Consultate solo in parte

- **CREPE**, Kim et al., 2018 ([arXiv:1802.06182](https://arxiv.org/abs/1802.06182)): bin di 20 cent, audio a 16 kHz; 22 milioni di parametri secondo SwiftF0.
- **PESTO**, Riou et al., 2025 ([arXiv:2508.01488](https://arxiv.org/abs/2508.01488)): 130 mila parametri, latenza sotto i 10 ms.
- **SWIPE e reti neurali**, 2025 ([arXiv:2507.11233](https://arxiv.org/abs/2507.11233)): SWIPE rende più di quanto riportato in precedenza.
- **The Human Auditory System and Audio** ([arXiv:2307.00084](https://arxiv.org/abs/2307.00084)): con toni puri la minima differenza udibile è di circa 3 cent a 2 kHz, 17 a 250 Hz e 45 a 125 Hz; con suoni complessi scende fino a circa 1 cent.
- **Pitch e timbro**, 2013 ([PMC3774646](https://pmc.ncbi.nlm.nih.gov/articles/PMC3774646/)): soglia media di 14,6 cent nei musicisti e 44,1 nei non musicisti, con toni puri a 349 Hz.
- **Intervalli musicali**, McDermott et al., 2010 ([PMC2981111](https://pmc.ncbi.nlm.nih.gov/articles/PMC2981111/)): soglia tipica di circa un quinto di semitono.

### Non accessibili

Questi testi non erano scaricabili durante la ricerca. Quello che TUNA ne usa viene da conoscenze generali e da fonti indirette, non dalla lettura del documento.

- McLeod e Wyvill, *A Smarter Way to Find Pitch*, ICMC 2005, e la tesi di McLeod: il metodo NSDF usato nel primo passo.
- Hodgkinson, Timoney e Lazzarini, DAFx 2010: variazione dell'altezza dopo il pizzico.
- Hirst, University of Stirling, e la tesi su Theseus (902299): accordatori per telefono.

## Dalle fonti alle scelte

| Problema | Scelta |
| --- | --- |
| Errori d'ottava | Autocorrelazione normalizzata (NSDF); vince il primo picco alto almeno il 92% del massimo |
| Seconda armonica molto più forte della fondamentale (misurato su un Mi♭ basso reale) | Se il segnale si ripete nettamente meglio dopo 2 o 3 periodi che dopo uno, vince il periodo lungo; inoltre un salto d'ottava verso l'alto deve durare circa 0,5 s |
| Microfoni che tagliano i bassi | Il periodo si ricava da tutte le armoniche, quindi la fondamentale può mancare |
| Corde rigide che fanno leggere troppo alto | Regressione di `(f_m/m)²` su `m²` nelle prime 6 armoniche: separa `f0` da `B` |
| Armoniche deboli per il punto di pizzico | Ogni armonica pesa in base alla sua ampiezza |
| Filtri per la voce del telefono | Sorgente `UNPROCESSED` su Android, modalità `.measurement` su iOS |
| Lettura che trema | Mediana di 5 letture e filtro che rallenta solo quando la nota è ferma |
| Quando dire "accordata" | Entro ±2 cent per 250 ms, vicino al limite dell'udito; si spegne oltre ±4 |

**Perché non una rete neurale:** quelle esaminate sono pensate per voce e rumore, con tolleranze di decine di cent. Qui il segnale è una corda sola vicina al telefono e serve una precisione di circa 1 cent, che il metodo classico raggiunge senza modelli da distribuire.
