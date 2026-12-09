-- Quanti giocatori ha ogni squadra, capitano compreso (configurazioni.giocatori_per_squadra).
-- Serve al controllo delle offerte: un capitano non può puntare tanto da restare senza Berlu per completare la squadra
-- (deve tenere almeno 1 Berlu per ogni posto che gli resterà libero). Si cambia dalla scheda Configurazioni di /admin.
-- Idempotente: si può rieseguire senza cambiare un valore già modificato.
BEGIN;

INSERT INTO fanta_torneo.configurazioni (chiave, valore, descrizione)
VALUES ('giocatori_per_squadra', '10', 'Giocatori per squadra, capitano compreso: ogni capitano deve tenere almeno 1 Berlu per ogni posto ancora libero, quindi non può offrire di più')
ON CONFLICT (chiave) DO NOTHING;

COMMIT;
