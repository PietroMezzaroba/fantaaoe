// Iscrizione alla sesta edizione, condivisa da tutte le pagine: se le iscrizioni sono aperte, se l'utente è già iscritto
// e se la finestra di conferma è aperta. La usano InvitoIscrizione (avviso in cima a ogni pagina, in App.vue) e la landing.
import { reactive } from 'vue'
import { api } from './api.js'

export const iscrizione = reactive({ caricata: false, aperte: false, giaIscritto: false, finestra: false })

// da chiamare quando si sa che l'utente è connesso (e dopo un'iscrizione andata a buon fine)
export async function caricaIscrizione() {
  try {
    const s = await api('profilo/iscrizione')
    iscrizione.aperte = !!s.aperte
    iscrizione.giaIscritto = !!s.giaIscritto
  } catch {
    /* senza risposta l'avviso semplicemente non compare */
  } finally {
    iscrizione.caricata = true
  }
}

export const apriIscrizione = () => { iscrizione.finestra = true }
