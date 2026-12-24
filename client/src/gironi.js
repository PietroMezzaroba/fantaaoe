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

export const nomeCorto = (nome) => nome.replace(/^Team /, '')

// ---------- risultati ----------
export const giocata = (s) => s.vinte1 != null
// i punti di una sfida dipendono solo dalle partite vinte su tre: 4, 3, 2 o 1
const puntiDi = (vinte) => vinte + 1

function conti(id, sfide) {
  const r = { giocate: 0, vinte: 0, perse: 0, punti: 0, cappotti: 0 }
  for (const s of sfide) {
    if (!giocata(s) || (s.idSquadra1 !== id && s.idSquadra2 !== id)) continue
    const [v, p] = s.idSquadra1 === id ? [s.vinte1, s.vinte2] : [s.vinte2, s.vinte1]
    r.giocate++
    r.vinte += v
    r.perse += p
    r.punti += puntiDi(v)
    if (v === 3) r.cappotti++
  }
  return r
}

// Classifica delle squadre indicate: punti; a parità gli scontri diretti (se le squadre pari hanno giocato tra loro lo stesso
// numero di sfide), poi i 3–0. Chi resta pari anche così ha lo stesso posto e l'ordine è quello del tabellone.
export function classifica(ids, sfide) {
  const righe = ids.map((id, i) => ({ id, i, ...conti(id, sfide) }))
  for (const r of righe) {
    const pari = righe.filter((x) => x.punti === r.punti).map((x) => x.id)
    const tra = sfide.filter((s) => pari.includes(s.idSquadra1) && pari.includes(s.idSquadra2))
    const quante = pari.map((id) => conti(id, tra).giocate)
    r.diretti = quante.every((n) => n === quante[0]) ? conti(r.id, tra).punti : 0
  }
  const meglio = (a, b) => b.punti - a.punti || b.diretti - a.diretti || b.cappotti - a.cappotti
  righe.sort((a, b) => meglio(a, b) || a.i - b.i)
  righe.forEach((r, i) => { r.posto = i && !meglio(righe[i - 1], r) ? righe[i - 1].posto : i + 1 })
  return righe
}

// L'incontro tra due squadre: le sue tre sfide e le partite vinte in tutto, nell'ordine in cui si chiedono le squadre
export function incontro(a, b, sfide) {
  const sue = sfide.filter((s) => (s.idSquadra1 === a && s.idSquadra2 === b) || (s.idSquadra1 === b && s.idSquadra2 === a))
  const fatte = sue.filter(giocata)
  const date = sue.filter((s) => !giocata(s) && s.quando).map((s) => s.quando).sort()
  return {
    totali: sue.length,
    fatte: fatte.length,
    vinteA: conti(a, fatte).vinte,
    vinteB: conti(b, fatte).vinte,
    prossima: date[0] ?? null,
  }
}
