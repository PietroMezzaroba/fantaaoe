// Gironi della 6ª edizione, sorteggiati il 24/12/2026: l'ordine delle squadre è quello del tabellone (A1, A2, A3…).
// id = fanta_torneo.squadre.id; il nome serve solo se la squadra non arriva dal server.
export const GIRONI = [
  { lettera: 'A', squadre: [{ id: 35, nome: 'Team Diggio' }, { id: 38, nome: 'Team Giaggiazena' }, { id: 34, nome: 'Team Nottegente' }] },
  { lettera: 'B', squadre: [{ id: 32, nome: 'Team Belphy' }, { id: 37, nome: 'Team Melo' }, { id: 33, nome: 'Team Scranton' }] },
  { lettera: 'C', squadre: [{ id: 42, nome: 'Team Pier' }, { id: 36, nome: 'Team LoreDek' }, { id: 40, nome: 'Team KingDeros' }] },
]

// Date e punti dall'handbook 2026
export const DATE_GIRONI = 'dal 7 gennaio al 2 febbraio'
export const DATE_FINALI = 'dal 3 al 28 febbraio'
export const PUNTI = [['3–0', 4], ['2–1', 3], ['1–2', 2], ['0–3', 1]]
