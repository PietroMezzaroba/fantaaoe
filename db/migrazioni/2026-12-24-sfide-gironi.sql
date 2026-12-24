-- Sfide dei gironi: ogni incontro tra due squadre sono tre sfide (fasce A, B e C) da tre partite, che si giocano tutte.
-- quando = data fissata (NULL = da fissare); vinte_1/vinte_2 = partite vinte dalle due squadre (NULL = non giocata).
-- Idempotente: le 27 sfide si creano una volta sola, date e risultati già inseriti non si toccano.
BEGIN;

CREATE TABLE IF NOT EXISTS fanta_torneo.sfide (
    id             serial PRIMARY KEY,
    girone         text NOT NULL CHECK (girone IN ('A','B','C')),
    id_squadra_1   int  NOT NULL REFERENCES fanta_torneo.squadre (id),
    id_squadra_2   int  NOT NULL REFERENCES fanta_torneo.squadre (id),
    fascia         text NOT NULL CHECK (fascia IN ('A','B','C')),
    quando         timestamptz,
    vinte_1        smallint,
    vinte_2        smallint,
    aggiornata_il  timestamptz NOT NULL DEFAULT now(),
    aggiornata_da  text,
    CHECK (id_squadra_1 <> id_squadra_2),
    CHECK (num_nonnulls(vinte_1, vinte_2) IN (0, 2)),
    CHECK (vinte_1 >= 0 AND vinte_2 >= 0 AND vinte_1 + vinte_2 = 3),
    UNIQUE (id_squadra_1, id_squadra_2, fascia)
);
-- le sfide le crea questo file: il sito le legge e ne cambia data e risultato
GRANT SELECT, UPDATE ON fanta_torneo.sfide TO fanta_lettura;

INSERT INTO fanta_torneo.sfide (girone, id_squadra_1, id_squadra_2, fascia)
SELECT g.girone, s1.id, s2.id, f.fascia
FROM (VALUES
    ('A', 'Team Diggio',      'Team Giaggiazena'),
    ('A', 'Team Giaggiazena', 'Team Nottegente'),
    ('A', 'Team Nottegente',  'Team Diggio'),
    ('B', 'Team Belphy',      'Team Melo'),
    ('B', 'Team Melo',        'Team Scranton'),
    ('B', 'Team Scranton',    'Team Belphy'),
    ('C', 'Team Pier',        'Team LoreDek'),
    ('C', 'Team LoreDek',     'Team KingDeros'),
    ('C', 'Team KingDeros',   'Team Pier')
) AS g (girone, uno, due)
JOIN fanta_torneo.squadre s1 ON s1.nome = g.uno
JOIN fanta_torneo.squadre s2 ON s2.nome = g.due
CROSS JOIN (VALUES ('A'), ('B'), ('C')) AS f (fascia)
ORDER BY g.girone, s1.id, s2.id, f.fascia
ON CONFLICT (id_squadra_1, id_squadra_2, fascia) DO NOTHING;

-- se manca una squadra (nome cambiato) ci si ferma qui, senza lasciare il lavoro a metà
DO $$ BEGIN
    IF (SELECT count(*) FROM fanta_torneo.sfide) <> 27 THEN RAISE EXCEPTION 'attese 27 sfide'; END IF;
END $$;

COMMIT;
