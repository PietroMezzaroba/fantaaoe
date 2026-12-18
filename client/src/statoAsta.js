// A che punto è l'asta (configurazioni.stato_globale_asta e data_asta), condiviso da home, menu e pagina /asta.
// Si legge all'apertura e si rilegge quando il server avvisa (evento "stato") o dopo una riconnessione: niente polling.
import { reactive, computed } from 'vue'
import { api } from './api.js'
import { ascoltaAsta, sparpaglia } from './astaLive.js'

export const statoAsta = reactive({ letto: false, attiva: false, finita: false, data: null })

async function leggi() {
  try {
    const s = await api('asta/stato')
    Object.assign(statoAsta, { attiva: !!s.attiva, finita: !!s.finita, data: s.data ?? null })
  } catch {
    /* resta lo stato precedente: il prossimo avviso o la riconnessione lo rileggono */
  } finally {
    statoAsta.letto = true
  }
}

// Da chiamare una volta in App.vue; restituisce la funzione che smette di ascoltare.
export function seguiStatoAsta() {
  leggi()
  return ascoltaAsta({ suEvento: (e) => e.tipo === 'stato' && sparpaglia(leggi, true), suRiconnesso: leggi })
}

// "martedì 22 dicembre", oppure null se il giorno non è ancora fissato
export const giornoAsta = computed(() => {
  if (!statoAsta.data) return null
  const g = new Date(`${statoAsta.data}T12:00:00`)
  return Number.isNaN(g.getTime()) ? null : g.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
})
