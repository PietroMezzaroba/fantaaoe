-- La fase "chiamata_giocatore" di configurazioni.fase_flusso_asta si chiama ora "chiamata giocatore" (con lo spazio).
-- Da eseguire insieme al rilascio del codice: tocca solo la riga che ha ancora il vecchio valore.
UPDATE fanta_torneo.configurazioni
SET valore = 'chiamata giocatore',
    descrizione = replace(descrizione, 'chiamata_giocatore', 'chiamata giocatore')
WHERE chiave = 'fase_flusso_asta';
