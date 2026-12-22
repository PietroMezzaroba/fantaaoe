// Stime dei prezzi d'asta, per i capitani. Idea e numeri di partenza: il foglio Excel di mordicchiotto (20/12/2026).
// Si calcolano qui nel browser con dati già pubblici (iscritti, classifica, squadre) e si rifanno a ogni acquisto:
// se i primi vanno via cari, agli altri restano meno Berlu e le loro stime scendono, e viceversa.
// Sono stime ricavate dagli ELO, non prezzi di aste passate: conta più l'ordine dei giocatori che la cifra esatta.

export const BUDGET_INIZIALE = 401 // regolamento: Berlu di ogni capitano prima dell'asta
export const GIOCATORI_PER_SQUADRA = 11 // capitano compreso, come giocatori_per_squadra nel database

const QUOTA_SPESA = 0.97 // qualche Berlu avanza sempre
const ESPONENTE = 2 // più è alto, più i primi costano rispetto agli altri
const ELO_BASE = 1100 // sotto questo livello si paga la base d'asta (1)
const PESO_ISCRIZIONE = 0.6 // l'ELO che tutti i capitani vedono; il resto è la forza di oggi
const PESO_1V1 = 0.35
const PESO_SQUADRA = 0.35 // ranked a squadre: il torneo è 3 contro 3
const PESO_INTERNO = 0.3 // ELO dei TG Dito, conta meno per chi ne ha giocati pochi
const DITI_A_META = 20
const FORCHETTA = 0.25 // minimo e massimo = stima ± un quarto

function mediaEScarto(valori) {
  const v = valori.filter((x) => x != null)
  const media = v.reduce((t, x) => t + x, 0) / (v.length || 1)
  const scarto = Math.sqrt(v.reduce((t, x) => t + (x - media) ** 2, 0) / Math.max(1, v.length - 1))
  return { media, scarto: scarto || 1 }
}

// Il valore di ogni iscritto: ELO di iscrizione e forza di oggi, con ELO a squadre e interno riportati sulla scala dell'1v1.
// iscritti: /api/iscritti; giocatori: /api/giocatori?tutti=true. Restituisce Map nome -> valore.
export function valoriGiocatori(iscritti, giocatori) {
  const perId = new Map(giocatori.map((g) => [g.playerId, g]))
  const righe = iscritti.map((i) => {
    const g = perId.get(i.playerId)
    return { nome: i.nick, elo: i.elo1v1 ?? 0, uno: g?.elo1v1 ?? null, squadra: g?.eloTg ?? null, interno: g?.eloInterno ?? null, diti: g?.nDiti ?? 0 }
  })
  const uno = mediaEScarto(righe.map((r) => r.uno))
  const squadra = mediaEScarto(righe.map((r) => r.squadra))
  const interno = mediaEScarto(righe.map((r) => r.interno))
  const suScala1v1 = (x, da) => uno.media + ((x - da.media) * uno.scarto) / da.scarto

  return new Map(righe.map((r) => {
    let somma = 0
    let pesi = 0
    const aggiungi = (valore, peso) => { somma += valore * peso; pesi += peso }
    if (r.uno != null) aggiungi(r.uno, PESO_1V1)
    if (r.squadra != null) aggiungi(suScala1v1(r.squadra, squadra), PESO_SQUADRA)
    if (r.interno != null) aggiungi(suScala1v1(r.interno, interno), (PESO_INTERNO * r.diti) / (r.diti + DITI_A_META))
    const oggi = pesi ? somma / pesi : r.elo // senza dati in classifica resta l'ELO di iscrizione
    return [r.nome, PESO_ISCRIZIONE * r.elo + (1 - PESO_ISCRIZIONE) * oggi]
  }))
}

// Le stime dei giocatori non ancora comprati.
// valori: Map di valoriGiocatori; daComprare: nomi; squadre: [{ credito, posti, massimo }] (posti = quanti ne mancano).
// Restituisce Map nome -> { stima, minimo, massimo }.
export function calcolaStime(valori, daComprare, squadre) {
  const posti = squadre.reduce((t, s) => t + s.posti, 0)
  const comprabili = Math.min(posti, daComprare.length)
  const tetto = Math.max(0, ...squadre.map((s) => s.massimo ?? 0)) // nessuno può offrire più del capitano più ricco
  if (!comprabili || !tetto) return new Map()

  const berlu = squadre.reduce((t, s) => t + (s.posti ? s.credito : 0), 0)
  const peso = (nome) => (Math.max(0, (valori.get(nome) ?? 0) - ELO_BASE) / 1000) ** ESPONENTE
  const pesi = daComprare.reduce((t, n) => t + peso(n), 0)
  const oltreLaBase = Math.max(0, berlu * QUOTA_SPESA - comprabili)
  const perPeso = pesi ? oltreLaBase / ((pesi * comprabili) / daComprare.length) : 0

  const entro = (x) => Math.min(tetto, Math.max(1, x))
  return new Map(daComprare.map((nome) => {
    const stima = entro(Math.round(1 + peso(nome) * perPeso))
    return [nome, { stima, minimo: entro(Math.round(stima * (1 - FORCHETTA))), massimo: entro(Math.ceil(stima * (1 + FORCHETTA))) }]
  }))
}
