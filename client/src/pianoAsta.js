// Il piano del capitano: stime dei prezzi (stimeAsta.js), i suoi Berlu e il tetto che si è dato per ogni giocatore.
// Condiviso dalla pagina "Il tuo piano" e dalla pagina dove si fanno le offerte.
// I tetti restano SOLO in questo browser (localStorage): non vanno al server, quindi né gli altri capitani né gli admin li vedono.
import { reactive, computed } from 'vue'
import { api } from './api.js'
import { sessione } from './sessione.js'
import { valoriGiocatori, calcolaStime, BUDGET_INIZIALE, GIOCATORI_PER_SQUADRA } from './stimeAsta.js'

export const piano = reactive({ caricato: false, errore: '', righe: [], squadre: [], tetti: {} })

const chiave = () => `fantaage_piano_${sessione.discordId ?? ''}`

function leggiTetti() {
  try {
    const t = JSON.parse(localStorage.getItem(chiave()) || '{}')
    piano.tetti = t && typeof t === 'object' && !Array.isArray(t) ? t : {}
  } catch {
    piano.tetti = {}
  }
}

// valore: intero da 1 in su; qualunque altra cosa toglie il giocatore dal piano
export function impostaTetto(nome, valore) {
  if (Number.isInteger(valore) && valore >= 1) piano.tetti[nome] = valore
  else delete piano.tetti[nome]
  try {
    localStorage.setItem(chiave(), JSON.stringify(piano.tetti))
  } catch {
    /* memoria del browser piena o bloccata: il piano vale finché la pagina resta aperta */
  }
}

let base = null // iscritti e classifica cambiano poco: si leggono una volta sola
let ultima = 0

// Rilegge squadre e giocatori liberi e rifà le stime. Prima dell'asta le squadre sono vuote: ogni capitano parte dal budget pieno.
export async function caricaPiano() {
  const questa = ++ultima
  try {
    base ??= Promise.all([api('iscritti'), api('giocatori?tutti=true')]).then(([iscritti, giocatori]) => ({ iscritti, valori: valoriGiocatori(iscritti, giocatori) }))
    const [{ iscritti, valori }, squadre, liberi] = await Promise.all([base, api('asta/squadre'), api('asta/giocatori-disponibili')])
    if (questa !== ultima) return // nel frattempo è partita una lettura più recente

    const presi = new Map() // nome -> { da, costo }
    for (const s of squadre) {
      if (s.capitano) presi.set(s.capitano, null) // i capitani non sono in vendita
      for (const g of s.giocatori) presi.set(g.nome, g.capitano ? null : { da: s.capitano, costo: g.costo, mio: s.idCapitano === sessione.discordId })
    }
    // chi è all'asta in questo momento non è più tra i liberi, ma finché non è venduto va ancora comprato
    const nomiLiberi = new Set(liberi.map((g) => g.nome))
    const daComprare = iscritti.filter((i) => (squadre.length ? i.stato === 'validato' && !presi.has(i.nick) : nomiLiberi.has(i.nick)))

    const conti = squadre.length
      ? squadre.filter((s) => s.idCapitano).map((s) => ({ credito: s.credito ?? 0, posti: postiLiberi(s), massimo: s.massimo }))
      : Array.from({ length: Math.max(1, iscritti.length - daComprare.length) }, contoIniziale)
    const stime = calcolaStime(valori, daComprare.map((i) => i.nick), conti)

    piano.righe = iscritti
      .filter((i) => daComprare.includes(i) || presi.get(i.nick))
      .map((i) => ({ nome: i.nick, elo: i.elo1v1, fascia: i.fascia && i.fascia !== 'da_calcolare' ? i.fascia : null, ...stime.get(i.nick), preso: presi.get(i.nick) ?? null }))
      .sort((a, b) => b.elo - a.elo || a.nome.localeCompare(b.nome))
    piano.squadre = squadre
    if (!piano.caricato) leggiTetti()
    piano.caricato = true
    piano.errore = ''
  } catch (e) {
    base = piano.caricato ? base : null // al prossimo tentativo si rilegge tutto
    if (questa === ultima) piano.errore = e.message
  }
}

const postiLiberi = (s) => Math.max(0, s.perSquadra - s.giocatori.length - (s.giocatori.some((g) => g.capitano) ? 0 : 1))
const contoIniziale = () => ({ credito: BUDGET_INIZIALE, posti: GIOCATORI_PER_SQUADRA - 1, massimo: BUDGET_INIZIALE - (GIOCATORI_PER_SQUADRA - 2) })

// i conti del capitano connesso (prima dell'asta, o per un admin senza squadra, quelli di partenza)
export const conto = computed(() => {
  const mia = piano.squadre.find((s) => s.idCapitano && s.idCapitano === sessione.discordId)
  const c = mia ? { credito: mia.credito ?? 0, posti: postiLiberi(mia), massimo: mia.massimo ?? 0 } : contoIniziale()
  return { ...c, media: c.posti ? Math.floor(c.credito / c.posti) : null }
})

export const rigaDi = (nome) => piano.righe.find((r) => r.nome === nome) ?? null
export const testoStima = (r) => (r?.stima == null ? '—' : r.minimo === r.massimo ? `${r.minimo}` : `${r.minimo}–${r.massimo}`)
