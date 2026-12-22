// La frase di ogni giocatore, per le pagine dell'asta. Si legge una volta sola per visita: le frasi non cambiano durante l'asta.
// Sono un di più: se non arrivano, i tasti non compaiono e l'asta funziona come sempre.
import { reactive } from 'vue'
import { api } from './api.js'

const frasi = reactive({}) // nome del giocatore -> frase
let lettura = null

export function caricaFrasi() {
  lettura ??= api('asta/frasi')
    .then((righe) => { for (const r of righe) frasi[r.nome] = r.frase })
    .catch(() => { lettura = null }) // si riprova alla prossima apertura della pagina
  return lettura
}

export const fraseDi = (nome) => frasi[nome] ?? null
