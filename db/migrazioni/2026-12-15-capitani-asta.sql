-- Pagina /capitani: chi può fare il capitano e quando, per decidere la data dell'asta.
-- Le sere stanno già in fanta_torneo.disponibilita (la stessa tabella di «La tua pagina»): qui c'è solo l'elenco dei candidati.
-- Idempotente. I nomi dei candidati NON stanno nel repo (è pubblico): si aggiungono dalla pagina.
BEGIN;

CREATE TABLE IF NOT EXISTS fanta_torneo.capitani_candidati (
    id_discord    text PRIMARY KEY REFERENCES fanta_torneo.utenti_discord (discord_id) ON DELETE CASCADE,
    risposta      text NOT NULL DEFAULT 'da_sentire' CHECK (risposta IN ('si', 'da_sentire', 'riserva', 'no')),
    note          text NOT NULL DEFAULT '',
    aggiornato_il timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON fanta_torneo.capitani_candidati TO fanta_lettura;

INSERT INTO fanta_torneo.configurazioni (chiave, valore, descrizione) VALUES
    ('date_asta_proposte', '', 'Giorni tra cui scegliere la data dell''asta (AAAA-MM-GG separati da virgola): sono le colonne della pagina /capitani'),
    ('data_asta', '', 'Giorno fissato per l''asta (AAAA-MM-GG); vuoto = non ancora deciso. Si sceglie dalla pagina /capitani')
ON CONFLICT (chiave) DO NOTHING;

COMMIT;
