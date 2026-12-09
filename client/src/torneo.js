// Date della 6ª edizione (annuncio di Null del 05/12/2026), condivise da landing e pagina iscritti.
export const EDIZIONE_6 = {
  apertura: new Date('2026-12-05T00:00:00+01:00'),
  chiusura: new Date('2026-12-13T23:59:00+01:00'),
}

export function statoIscrizioni(adesso = Date.now()) {
  if (adesso < EDIZIONE_6.apertura.getTime()) return 'da_aprire'
  return adesso <= EDIZIONE_6.chiusura.getTime() ? 'aperte' : 'chiuse'
}

export const TESTO_ISCRIZIONI = {
  aperte:
    'Iscrizioni aperte: chiudono il 13 dicembre 2026 alle 23:59 · asta dei capitani il 21 o il 23 dicembre · si gioca dal 1° gennaio',
  da_aprire: 'Sesta edizione: iscrizioni dal 5 al 13 dicembre 2026',
  chiuse: 'Sesta edizione: iscrizioni chiuse il 13 dicembre 2026',
}
