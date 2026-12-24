<div align="center">

<img src="client/public/logo-elmo.png" alt="Elmo del FantaAge" width="96" />

# FantaAge

**Il torneo a squadre della community Age of Empires Italia: asta dei capitani in diretta, rose, classifica e statistiche.**

[**Apri il sito →**](https://fantaaoe.tail17199a.ts.net)

![Vue 3](https://img.shields.io/badge/Vue-3-42b883?logo=vuedotjs&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white) ![.NET 10](https://img.shields.io/badge/.NET-10-512bd4?logo=dotnet&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Dapper-336791?logo=postgresql&logoColor=white) ![SignalR](https://img.shields.io/badge/tempo%20reale-SignalR-0078d4) [![Rilascio](https://github.com/PietroMezzaroba/fantaaoe/actions/workflows/rilascio.yml/badge.svg)](https://github.com/PietroMezzaroba/fantaaoe/actions/workflows/rilascio.yml)

</div>

![L'asta in corso: le rose degli 8 capitani, i giocatori liberi e le puntate con il timer](docs/schermate/asta.jpg)
<sub>L'asta vista da un capitano (asta di prova): a sinistra le rose che si riempiono, al centro i giocatori liberi, a destra puntate, timer e i suoi conti.</sub>

## Cos'è

Il **FantaAge** è il torneo a squadre della community italiana di Age of Empires II. Ogni anno i giocatori si iscrivono, gli admin scelgono 8 capitani e la sera dell'asta i capitani si contendono gli altri giocatori a colpi di **Berlu**, la moneta del torneo (401 a testa). Dopo l'asta le squadre si sfidano in partite 3 contro 3.

Questo repo contiene il sito del torneo. È pensato per tre tipi di persone:

| Chi | Cosa ci fa |
|---|---|
| **Chiunque** | Guarda l'asta in diretta senza accedere, consulta iscritti, classifica, partite e civiltà |
| **Giocatori** | Entrano con Discord, si iscrivono, segnano le sere in cui possono giocare |
| **Capitani** | Preparano l'asta con le stime dei prezzi, chiamano i giocatori e fanno offerte dal vivo |
| **Streamer e admin** | Guidano l'asta (timer, pausa, chiusura delle offerte), confermano iscrizioni, ELO e fasce |

## Cosa sa fare

### 🏛️ Asta dal vivo
- **In tempo reale per tutti**: puntate, timer, acquisti e rose si aggiornano da soli con SignalR, senza ricaricare. Una striscia in home avvisa quando l'asta è in corso.
- **Turno di chiamata a serpente**: si parte dal capitano con l'ELO più basso (1 → 8, poi 8 → 1, …).
- **Riserva di Berlu**: nessuno può offrire tanto da restare senza Berlu per completare la squadra (almeno 1 per ogni posto libero).
- **Regia dello streamer**: termina l'offerta, mette in pausa il timer, annulla un acquisto sbagliato restituendo i Berlu.

### 🧭 Piano del capitano

![La pagina «Il tuo piano»: Berlu, posti, offerta massima e la stima di prezzo di ogni giocatore](docs/schermate/piano-capitano.jpg)

- **Stima di prezzo per ogni giocatore**, ricavata dagli ELO (iscrizione, 1v1 e squadre di oggi, TG Dito) e dai Berlu che restano a tutti. Si **ricalcola a ogni acquisto**: se i primi vanno via cari, le stime degli altri scendono.
- **Tetto personale**: il capitano scrive fin dove vuole arrivare; durante l'asta stima e tetto compaiono sopra le puntate e la riga diventa rossa quando la puntata lo raggiunge.
- Il piano resta **solo nel browser del capitano**: non passa dal server e non lo vede nessun altro.

### 📊 Classifica, partite e civiltà

| Classifica | Civiltà |
|---|---|
| ![Classifica con ELO interno, 1v1, a squadre, Diti giocati e winrate](docs/schermate/classifica.jpg) | ![Le 56 civiltà con partite, uscita e winrate](docs/schermate/civilta.jpg) |

- **Classifica** con l'ELO interno delle serate TG Dito e gli ELO ranked di oggi (per chi ha più account vale il più alto).
- **Storico delle partite**, scheda di ogni giocatore con andamento dell'ELO e civiltà preferite.
- **Statistiche delle 56 civiltà**: quante volte escono e quanto vincono, su sempre, un anno o 90 giorni.

### 🛡️ Iscrizioni e gestione
- **Accesso con Discord**: i ruoli (admin, capitano, streamer) arrivano dal server Discord e dal database.
- **Iscrizione in un passo** dal profilo, con conferma degli admin, seeding e fasce A/B/C.
- **Capitani e data dell'asta**: griglia capitani × sere per trovare il giorno in cui ci sono tutti.
- **Area admin**: iscritti, squadre, portafogli, configurazioni dell'asta e chi è online in quel momento.

## Come funziona

```mermaid
flowchart LR
    B["Browser<br/>Vue 3 + Vite (PWA)"] -- "HTTP /api" --> S["Server<br/>ASP.NET Core .NET 10"]
    B <-- "WebSocket /hubs/asta<br/>(SignalR)" --> S
    S -- "Dapper + Npgsql" --> D[("PostgreSQL<br/>schemi fanta e fanta_torneo")]
    S -- "OAuth" --> DC["Discord<br/>accesso e ruoli"]
    G["GitHub Actions"] -- "immagine Docker<br/>a ogni push su main" --> S
```

- **`fanta`**: i dati delle serate TG Dito (giocatori, account, partite, ELO), in sola lettura.
- **`fanta_torneo`**: tutto quello del torneo (utenti, iscrizioni, squadre, asta, configurazioni).
- Ogni azione dell'asta passa dal server, che controlla turno, credito e riserva, salva e avvisa tutti i browser collegati.

## Struttura del repo

```text
fantaaoe/
├── client/                Sito: Vue 3 + Vite, installabile come app (PWA)
│   ├── src/pagine/        Una pagina per indirizzo (Asta, AstaPiano, Classifica, Iscritti, …)
│   ├── src/componenti/    Pezzi riusati: rose, puntate, giocatori liberi, tabelle
│   ├── src/stimeAsta.js   Formula delle stime di prezzo
│   └── public/            Icone, stemmi delle civiltà, sprite di AoE2 DE
├── server/                API ASP.NET Core .NET 10 (Dapper + Npgsql)
│   ├── Controller/        Un controller per area: Asta, Admin, Capitani, Giocatori, …
│   └── Servizi/           Hub SignalR, timer dell'asta, ruoli da Discord
├── db/
│   ├── migrazioni/        Modifiche allo schema, un file per rilascio
│   └── setup-locale.sql   Database di prova con utenti finti
├── docs/schermate/        Le immagini di questa pagina
├── Dockerfile             Compila client e server in un'unica immagine
└── .github/workflows/     «Prova» su ogni pull request, «Rilascio» su main
```

## Provarlo in locale

**Solo il sito, con i dati veri** (non serve altro che Node):

```bash
cd client
npm install
API_URL=https://fantaaoe.tail17199a.ts.net npm run dev
```

**Tutto in locale**, server e database compresi (servono .NET 10 e PostgreSQL):

```bash
createdb fantaaoe
psql -d fantaaoe -f db/setup-locale.sql
export ConnectionStrings__Aoe="Host=localhost;Database=fantaaoe;Username=postgres;Password=LA_TUA_PASSWORD;Search Path=fanta,fanta_torneo"
cd server && dotnet run
```

Poi, in un altro terminale, `cd client && npm run dev`. Il database di prova ha 50 utenti finti (`Giocatore_1` … `Giocatore_50`, password `password`) per provare l'asta con il login di sviluppo. Altri dettagli in [`db/README.md`](db/README.md).

## Come si rilascia

1. Ogni modifica passa da una **pull request**: il controllo «Prova» compila l'immagine e segnala gli errori prima del merge.
2. Il **merge su `main` è la pubblicazione**: GitHub Actions costruisce l'immagine Docker (Linux ARM64) e il server la scarica da solo in pochi minuti.
3. Se la modifica tocca il database, lo script in `db/migrazioni/` va lanciato **prima** del merge.
4. `/api/salute` dice quale versione è online.

## API principali

| Percorso | Cosa restituisce |
|---|---|
| `GET /api/salute` | Stato, versione online, database raggiungibile |
| `GET /api/iscritti` | Iscritti all'edizione con ELO, fascia e squadra |
| `GET /api/giocatori` · `/api/giocatori/{id}` | Classifica e scheda di un giocatore |
| `GET /api/partite` · `/api/partite/{id}` | Storico delle partite dei TG Dito |
| `GET /api/sfide` · `PUT /api/sfide/{id}` | Sfide dei gironi; data e risultato li cambiano admin e streamer |
| `GET /api/civ` | Partite e vittorie per civiltà |
| `GET /api/asta/stato` | Se l'asta è in corso, finita o in che giorno si tiene |
| `GET /api/asta/squadre` | Rose, Berlu rimasti e offerta massima di ogni capitano |
| `GET /api/asta/puntate` | Giocatore all'asta, puntate e timer |
| `GET /api/asta/giocatori-disponibili` | Giocatori ancora liberi |
| `POST /api/asta/chiamata` · `/api/asta/offerta` | Chiamata e offerta (solo capitani, al loro turno) |
| `WS /hubs/asta` | Eventi dell'asta in tempo reale (SignalR) |

Le pagine pubbliche non hanno dati personali: niente id Discord, niente note degli admin, niente disponibilità.

## Regole del server

- L'app ascolta in **HTTP sulla porta 8080**: l'HTTPS è già davanti.
- **Niente file salvati su disco**: tutto va nel database.
- **Segreti** (connessione al database, chiavi di Discord) solo da **variabili d'ambiente**, mai nel repo.
- Memoria massima **512 MB**.

## Chi ci lavora

Sito di **Pietro** e **Jason** (`Cala86`) per la community **Age of Empires Italia**, con le idee di admin e giocatori. Le stime dell'asta partono da un foglio di **mordicchiotto**.

## Licenza

Il codice è sotto licenza [MIT](LICENSE): si può leggere, copiare e riusare citando la fonte. Immagini, stemmi, sprite e musiche di Age of Empires II restano di Microsoft e non sono coperti dalla licenza.

<sub>FantaAge was created under Microsoft's "[Game Content Usage Rules](https://www.xbox.com/en-US/developers/rules)" using assets from Age of Empires II: Definitive Edition, and it is not endorsed by or affiliated with Microsoft.</sub>
