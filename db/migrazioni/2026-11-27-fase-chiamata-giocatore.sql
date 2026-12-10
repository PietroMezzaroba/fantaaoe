-- La fase "chiamata_giocatore" di configurazioni.fase_flusso_asta si chiama ora "chiamata giocatore" (con lo spazio).
-- Da eseguire insieme al rilascio del codice. Cambia il valore solo se ha ancora il vecchio nome (una fase diversa, per esempio
-- 'fase di acquisto', resta com'è) e corregge il testo della descrizione. Si può rilanciare senza danni.
UPDATE fanta_torneo.configurazioni
SET valore = CASE WHEN valore = 'chiamata_giocatore' THEN 'chiamata giocatore' ELSE valore END,
    descrizione = replace(descrizione, 'chiamata_giocatore', 'chiamata giocatore')
WHERE chiave = 'fase_flusso_asta';
