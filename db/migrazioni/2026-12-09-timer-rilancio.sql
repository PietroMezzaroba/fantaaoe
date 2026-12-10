-- Timer dei rilanci (configurazioni.timer_asta_secondi_rilancio): la prima offerta di un giocatore parte da timer_asta_secondi,
-- dalle offerte successive il timer riparte da questo valore, più basso. Si cambia dalla scheda Configurazioni di /admin (intero da 1 a 200).
-- Idempotente: si può rieseguire senza cambiare un valore già modificato.
BEGIN;

INSERT INTO fanta_torneo.configurazioni (chiave, valore, descrizione)
VALUES ('timer_asta_secondi_rilancio', '60', 'Secondi del timer dopo ogni rilancio: la prima offerta di un giocatore usa timer_asta_secondi, dalla seconda in poi il timer riparte da questo valore (più basso, perché i capitani hanno meno tempo per pensarci)')
ON CONFLICT (chiave) DO NOTHING;

COMMIT;
