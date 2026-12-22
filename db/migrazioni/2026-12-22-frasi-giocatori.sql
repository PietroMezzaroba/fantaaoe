-- Una frase per ogni giocatore, mostrata nelle pagine dell'asta (lista dei disponibili e giocatore all'asta).
-- Tabella a parte: le letture e le scritture dell'asta non la toccano. Idempotente.
-- Le frasi NON stanno nel repo (è pubblico): si caricano direttamente nel database.
BEGIN;

CREATE TABLE IF NOT EXISTS fanta_torneo.frasi_giocatori (
    id_discord    text PRIMARY KEY REFERENCES fanta_torneo.utenti_iscritti (id_discord) ON DELETE CASCADE,
    frase         text NOT NULL CHECK (frase <> ''),
    aggiornata_il timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON fanta_torneo.frasi_giocatori TO fanta_lettura;

COMMIT;
