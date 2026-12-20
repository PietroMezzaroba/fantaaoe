<script setup>
// Riquadro con i giocatori ancora disponibili: ricerca per nome (anche parziale) e, sotto, l'elenco con l'ELO a fianco.
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { api, apiPost } from '../api.js'
import StatoDati from './StatoDati.vue'
import FinestraModale from './FinestraModale.vue'
import { ascoltaAsta, sparpaglia } from '../astaLive.js'
import { moneta, caricaValuta } from '../valuta.js'
import { piano, rigaDi, testoStima } from '../pianoAsta.js'

// chiamabile = true: ogni giocatore ha il tasto per fare la prima offerta (pagina "Inizia l'asta")
// spettatore = true: pagina pubblica, riletture sparpagliate
const props = defineProps({ chiamabile: { type: Boolean, default: false }, spettatore: Boolean })

const giocatori = ref([])
// chi può chiamare vede evidenziati i giocatori del suo piano, con il tetto accanto al nome
const tettoDi = (g) => (props.chiamabile ? piano.tetti[g.nome] ?? null : null)
const caricamento = ref(true)
const errore = ref('')
const ricerca = ref('')

async function carica(silenzioso = false) {
  if (!silenzioso) caricamento.value = true
  errore.value = ''
  try {
    giocatori.value = await api('asta/giocatori-disponibili')
  } catch (e) {
    errore.value = e.message
  } finally {
    caricamento.value = false
  }
}
// i tasti "Offri" si attivano solo se è il turno dell'utente (fase chiamata giocatore e capitano di turno)
const tuoTurno = ref(false)
const massimoPrimaPuntata = ref(null) // quanto può spendere al massimo chi è di turno (credito meno la riserva per completare la squadra)
async function caricaTurno() {
  try {
    const t = await api('asta/turno')
    tuoTurno.value = t.tuoTurno
    massimoPrimaPuntata.value = t.massimo ?? null
  } catch {
    tuoTurno.value = false
    massimoPrimaPuntata.value = null
  }
}
// elenco e turno cambiano solo quando qualcuno chiama un giocatore: il server lo comunica (SignalR), niente polling
// il turno serve solo a chi può chiamare; dopo il primo caricamento l'elenco resta a schermo mentre si rilegge
const ricarica = (silenzioso = true) => Promise.all([carica(silenzioso), props.chiamabile && caricaTurno()])
let smettiDiAscoltare = () => {}
onMounted(() => {
  caricaValuta()
  ricarica(false)
  smettiDiAscoltare = ascoltaAsta({ suEvento: (e) => !['offerta', 'timer'].includes(e.tipo) && sparpaglia(ricarica, props.spettatore), suRiconnesso: () => ricarica() })
})
onBeforeUnmount(() => smettiDiAscoltare())

// dialog della prima offerta su un giocatore: salva la chiamata (asta_giocatori_chiamati); il server controlla turno e credito
const vFocus = { mounted: (el) => el.focus() }
const scelto = ref(null)
const primaPuntata = ref('')
// la prima puntata va da 1 al massimo che si può spendere (0 o niente = squadra completa o senza Berlu: non si può puntare)
const massimo = computed(() => massimoPrimaPuntata.value ?? 0)
const puntataValida = computed(() => Number.isInteger(primaPuntata.value) && primaPuntata.value >= 1 && primaPuntata.value <= massimo.value)
const invio = ref(false)
const erroreChiamata = ref('')
function apri(g) {
  scelto.value = g
  primaPuntata.value = ''
  erroreChiamata.value = ''
}
const chiudi = () => { scelto.value = null }
async function conferma() {
  if (!puntataValida.value || invio.value) return
  invio.value = true
  erroreChiamata.value = ''
  try {
    await apiPost('asta/chiamata', { idGiocatore: scelto.value.idDiscord, puntata: primaPuntata.value })
    chiudi()
    await Promise.all([carica(true), caricaTurno()]) // il giocatore chiamato esce dall'elenco e il turno passa al capitano successivo
  } catch (e) {
    erroreChiamata.value = e.message
  } finally {
    invio.value = false
  }
}

// filtra per nome senza badare a maiuscole/minuscole e accenti
const normalizza = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const visibili = computed(() => {
  const q = normalizza(ricerca.value.trim())
  return q ? giocatori.value.filter((g) => normalizza(g.nome).includes(q)) : giocatori.value
})
</script>

<template>
  <section class="disponibili" aria-labelledby="disponibili-titolo">
    <h2 id="disponibili-titolo" class="disponibili__titolo">Giocatori disponibili</h2>
    <input
      v-model="ricerca"
      type="search"
      class="campo disponibili__ricerca"
      placeholder="Cerca per nome"
      aria-label="Cerca un giocatore per nome"
      autocomplete="off"
    />
    <StatoDati
      :caricamento="caricamento"
      :errore="errore"
      :vuoto="!giocatori.length"
      :righe="6"
      testo-vuoto="Non ci sono giocatori disponibili."
      @riprova="carica()"
    >
      <!-- chi viene chiamato esce dalla lista e gli altri salgono scorrendo; mentre si cerca la lista cambia di colpo -->
      <TransitionGroup v-if="visibili.length" tag="ul" :name="ricerca ? 'disponibile-ferma' : 'disponibile'" class="disponibili__elenco">
        <li v-for="g in visibili" :key="g.idDiscord">
          <span class="disponibili__nome" :class="{ 'disponibili__nome--piano': tettoDi(g) !== null }" :title="tettoDi(g) !== null ? `${g.nome}, nel tuo piano fino a ${tettoDi(g)}` : g.nome">{{ g.nome }}</span>
          <span class="disponibili__elo">{{ g.elo }}</span>
          <button v-if="chiamabile" type="button" class="btn btn--sm disponibili__chiama" :disabled="!tuoTurno" :title="tuoTurno ? '' : 'Non è il tuo turno'" :aria-label="`Fai un'offerta per ${g.nome}`" @click="apri(g)">Offri</button>
        </li>
      </TransitionGroup>
      <p v-else class="muto piccolo">Nessun giocatore corrisponde a «{{ ricerca }}».</p>
    </StatoDati>
  </section>

  <FinestraModale v-if="scelto" titolo="Fai un'offerta" @chiudi="chiudi">
    <form class="offerta" @submit.prevent="conferma">
      <p>Sei sicuro di voler fare un'offerta per <strong>{{ scelto.nome }}</strong>?</p>
      <p v-if="rigaDi(scelto.nome)" class="piccolo">
        Stima {{ testoStima(rigaDi(scelto.nome)) }} {{ moneta.nome }}<template v-if="tettoDi(scelto) !== null">, il tuo tetto è {{ tettoDi(scelto) }}</template>.
      </p>
      <label class="offerta__campo">
        <span>Prima puntata:</span>
        <input v-model.number="primaPuntata" v-focus type="number" min="1" :max="massimo" step="1" class="campo" required />
        <small class="muto">Puoi spendere al massimo {{ massimo }} {{ moneta.nome }}</small>
      </label>
      <p v-if="erroreChiamata" class="offerta__errore" role="alert">{{ erroreChiamata }}</p>
      <div class="offerta__azioni">
        <button type="button" class="btn btn--linea" :disabled="invio" @click="chiudi">Annulla</button>
        <button type="submit" class="btn"
          :disabled="!puntataValida || invio">Fai la puntata</button>
      </div>
    </form>
  </FinestraModale>
</template>

<style scoped>
.disponibili {
  display: flex; flex-direction: column; gap: var(--space-xs); height: 100%; min-height: 0; padding: var(--space-xs);
  background: var(--color-paper-2); border: var(--rule-hair) solid var(--color-rule-2); border-radius: var(--radius-card);
}
.disponibili__titolo { margin: 0; font-size: var(--text-lg); font-weight: 600; text-align: center; }
.disponibili__ricerca { width: 100%; }
.disponibili__elenco { list-style: none; margin: 0; padding: 0; flex: 1 1 auto; min-height: 0; overflow: auto; font-size: var(--text-sm); }
.disponibili__elenco li {
  display: flex; justify-content: space-between; gap: var(--space-sm); padding: 1px var(--space-xs);
  border-bottom: var(--rule-hair) dashed var(--color-rule);
}
.disponibili__elenco li { align-items: center; }
/* tasto minimo: poco più alto del testo, così le righe restano compatte */
/* non cliccabile (non è il tuo turno): grigio e senza effetto al passaggio del mouse */
.disponibili__chiama:disabled, .disponibili__chiama:disabled:hover {
  background: var(--color-paper-3); border-color: var(--color-rule-2); color: var(--color-muted);
  opacity: 1; cursor: not-allowed; box-shadow: none;
}
.disponibili__chiama { flex: 0 0 auto; min-height: 0; height: auto; padding: 0 var(--space-xs); font-size: 0.7rem; line-height: 1.5; }
.offerta { display: grid; gap: var(--space-md); }
.offerta p { margin: 0; }
.offerta__errore { color: var(--color-danger, #e5484d); }
.offerta__campo { display: grid; gap: var(--space-2xs, 4px); }
.offerta__azioni { display: flex; justify-content: flex-end; gap: var(--space-xs); }
.disponibili__nome { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.disponibili__nome--piano { color: var(--color-accent); font-weight: 600; }
.disponibili__elo { font-variant-numeric: tabular-nums; font-weight: 600; }

/* ---------- movimento ---------- */
/* chi esce scivola fuori a destra: niente barra orizzontale mentre passa */
.disponibili__elenco { position: relative; overflow-x: hidden; }
.disponibile-move { transition: transform var(--dur-long) var(--ease-out); }
.disponibile-leave-active { position: absolute; left: 0; right: 0; transition: transform var(--dur-short) var(--ease-in); }
.disponibile-leave-to { transform: translateX(110%); }
</style>
