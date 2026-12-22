<script setup>
// Riquadro con i giocatori ancora disponibili: ricerca per nome (anche parziale) e, sotto, l'elenco con l'ELO a fianco.
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { api, apiPost } from '../api.js'
import StatoDati from './StatoDati.vue'
import FinestraModale from './FinestraModale.vue'
import { ascoltaAsta, sparpaglia } from '../astaLive.js'
import { moneta, caricaValuta } from '../valuta.js'
import { piano, rigaDi, testoStima } from '../pianoAsta.js'
import { caricaFrasi, fraseDi } from '../frasi.js'

// chiamabile = true: ogni giocatore ha il tasto per fare la prima offerta (pagina "Inizia l'asta")
// perTurno = true: ogni giocatore ha il tasto per chiamarlo a nome del capitano di turno (admin e streamer, "Gestisci l'asta")
// spettatore = true: pagina pubblica, riletture sparpagliate
const props = defineProps({ chiamabile: { type: Boolean, default: false }, perTurno: Boolean, spettatore: Boolean })

const giocatori = ref([])
// chi può chiamare vede evidenziati i giocatori del suo piano, con il tetto accanto al nome
const tettoDi = (g) => (props.chiamabile ? piano.tetti[g.nome] ?? null : null)
const caricamento = ref(true)
const errore = ref('')
const ricerca = ref('')
// una frase aperta alla volta: si legge sotto il nome, senza coprire puntate e timer
const fraseAperta = ref(null)
const titoloDi = (g) => (tettoDi(g) !== null ? `${g.nome}, nel tuo piano fino a ${tettoDi(g)}` : g.nome) + (fraseDi(g.nome) ? '. Clicca per la sua frase' : '')
async function apriFrase(g, riga) {
  fraseAperta.value = fraseAperta.value === g.idDiscord ? null : g.idDiscord
  if (!fraseAperta.value) return
  await nextTick()
  // in fondo al riquadro la frase resterebbe tagliata: si scorre solo la lista, la pagina resta ferma
  const lista = riga?.parentElement
  if (!lista) return
  const sotto = riga.getBoundingClientRect().bottom - lista.getBoundingClientRect().bottom
  if (sotto > 0) lista.scrollTop += sotto
}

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
const diTurno = ref(null) // { id, nome } del capitano che deve chiamare; null = non è il momento di chiamare
const massimoPrimaPuntata = ref(null) // quanto può spendere al massimo chi è di turno (credito meno la riserva per completare la squadra)
async function caricaTurno() {
  try {
    const t = await api('asta/turno')
    tuoTurno.value = t.tuoTurno
    diTurno.value = t.faseChiamata && t.idCapitano ? { id: t.idCapitano, nome: t.capitano } : null
    massimoPrimaPuntata.value = t.massimo ?? null
  } catch {
    tuoTurno.value = false
    diTurno.value = null
    massimoPrimaPuntata.value = null
  }
}
// elenco e turno cambiano solo quando qualcuno chiama un giocatore: il server lo comunica (SignalR), niente polling
// il turno serve solo a chi può chiamare; dopo il primo caricamento l'elenco resta a schermo mentre si rilegge
const ricarica = (silenzioso = true) => Promise.all([carica(silenzioso), (props.chiamabile || props.perTurno) && caricaTurno()])
let smettiDiAscoltare = () => {}
onMounted(() => {
  caricaValuta()
  caricaFrasi()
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

// admin e streamer: chiamano un giocatore a nome del capitano di turno. La finestra tiene il capitano che mostra:
// se intanto il turno passa a un altro, il server rifiuta
const daChiamare = ref(null) // { giocatore, capitano }
function apriPerTurno(g) {
  daChiamare.value = { giocatore: g, capitano: diTurno.value }
  erroreChiamata.value = ''
}
const chiudiPerTurno = () => { daChiamare.value = null }
async function confermaPerTurno() {
  if (invio.value) return
  invio.value = true
  erroreChiamata.value = ''
  try {
    await apiPost('asta/chiamata-per-turno', { idGiocatore: daChiamare.value.giocatore.idDiscord, idCapitano: daChiamare.value.capitano.id })
    chiudiPerTurno()
    await ricarica()
  } catch (e) {
    erroreChiamata.value = e.message
    await caricaTurno()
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
  <section class="disponibili" :class="{ 'disponibili--per-turno': perTurno }" aria-labelledby="disponibili-titolo">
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
      <!-- chi viene chiamato esce dalla lista e gli altri salgono scorrendo; mentre si cerca o si legge una frase la lista cambia di colpo -->
      <TransitionGroup v-if="visibili.length" tag="ul" :name="ricerca || fraseAperta ? 'disponibile-ferma' : 'disponibile'" class="disponibili__elenco">
        <li v-for="g in visibili" :key="g.idDiscord">
          <!-- chi ha una frase ha il nome cliccabile: così in lista non si perde spazio -->
          <component
            :is="fraseDi(g.nome) ? 'button' : 'span'"
            class="disponibili__nome"
            :class="{ 'disponibili__nome--piano': tettoDi(g) !== null }"
            :type="fraseDi(g.nome) ? 'button' : undefined"
            :aria-expanded="fraseDi(g.nome) ? fraseAperta === g.idDiscord : undefined"
            :title="titoloDi(g)"
            @click="fraseDi(g.nome) && apriFrase(g, $event.currentTarget.closest('li'))"
          >
            <svg v-if="fraseDi(g.nome)" class="disponibili__virgolette" viewBox="0 0 16 12" width="11" height="9" aria-hidden="true"><path d="M0 12V7Q0 1 6 0v2.4Q3.4 3.2 3.3 6H6v6zM9 12V7q0-6 6-7v2.4Q12.4 3.2 12.3 6H15v6z" /></svg>
            <span class="disponibili__testo">{{ g.nome }}</span>
          </component>
          <span class="disponibili__elo">{{ g.elo }}</span>
          <button v-if="chiamabile" type="button" class="btn btn--sm disponibili__chiama" :disabled="!tuoTurno" :title="tuoTurno ? '' : 'Non è il tuo turno'" :aria-label="`Fai un'offerta per ${g.nome}`" @click="apri(g)">Offri</button>
          <button v-else-if="perTurno" type="button" class="btn btn--sm disponibili__chiama" :disabled="!diTurno" :title="diTurno ? `Chiama a nome di ${diTurno.nome}` : 'Si può chiamare solo tra un\'offerta e l\'altra'" :aria-label="`Chiama ${g.nome}`" @click="apriPerTurno(g)">Chiama</button>
          <p v-if="fraseAperta === g.idDiscord && fraseDi(g.nome)" class="disponibili__frase"><strong>{{ g.nome }}</strong> {{ fraseDi(g.nome) }}</p>
        </li>
      </TransitionGroup>
      <p v-else class="muto piccolo">Nessun giocatore corrisponde a «{{ ricerca }}».</p>
    </StatoDati>
  </section>

  <FinestraModale v-if="scelto" titolo="Fai un'offerta" @chiudi="chiudi">
    <form class="offerta" @submit.prevent="conferma">
      <p>Sei sicuro di voler fare un'offerta per <strong>{{ scelto.nome }}</strong>?</p>
      <p v-if="fraseDi(scelto.nome)" class="offerta__frase">{{ fraseDi(scelto.nome) }}</p>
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

  <FinestraModale v-if="daChiamare" titolo="Chiama al posto del capitano" @chiudi="chiudiPerTurno">
    <form class="offerta" @submit.prevent="confermaPerTurno">
      <p><strong>{{ daChiamare.giocatore.nome }}</strong> va all'asta a nome di <strong>{{ daChiamare.capitano.nome }}</strong>, con una prima offerta da 1 {{ moneta.nome }}.</p>
      <p class="piccolo">Se nessuno rilancia, resta a {{ daChiamare.capitano.nome }}.</p>
      <p v-if="erroreChiamata" class="offerta__errore" role="alert">{{ erroreChiamata }}</p>
      <div class="offerta__azioni">
        <button type="button" class="btn btn--linea" :disabled="invio" @click="chiudiPerTurno">Annulla</button>
        <button v-focus type="submit" class="btn" :disabled="invio">Chiama</button>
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
  display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 var(--space-xs); padding: 1px var(--space-xs);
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
button.disponibili__nome { padding: 0; background: none; border: 0; font: inherit; color: inherit; text-align: left; cursor: pointer; }
button.disponibili__nome:hover, button.disponibili__nome[aria-expanded="true"] { color: var(--color-accent); }
.disponibili__virgolette { flex: 0 0 auto; fill: var(--color-muted); }
button.disponibili__nome:hover .disponibili__virgolette, button.disponibili__nome[aria-expanded="true"] .disponibili__virgolette { fill: var(--color-accent); }
/* sul telefono la riga è alta abbastanza per il dito */
@media (pointer: coarse) { button.disponibili__nome { min-height: 2.5rem; } }
.disponibili__frase { flex: 1 0 100%; margin: 0; padding: 2px 0 var(--space-xs); color: var(--color-ink-2); line-height: 1.4; overflow-wrap: anywhere; }
.disponibili__frase strong { color: var(--color-ink); }
.offerta__frase { color: var(--color-ink-2); font-size: var(--text-sm); line-height: 1.45; }
.offerta { display: grid; gap: var(--space-md); }
.offerta p { margin: 0; }
.offerta__errore { color: var(--color-danger, #e5484d); }
.offerta__campo { display: grid; gap: var(--space-2xs, 4px); }
.offerta__azioni { display: flex; justify-content: flex-end; gap: var(--space-xs); }
.disponibili__nome { flex: 1 1 0; min-width: 0; display: flex; align-items: center; gap: 6px; }
.disponibili__testo { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* chi chiama per gli altri deve leggere il nome intero: se non ci sta va a capo */
.disponibili--per-turno .disponibili__testo { white-space: normal; overflow-wrap: anywhere; line-height: 1.25; }
.disponibili__nome--piano, button.disponibili__nome--piano { color: var(--color-accent); font-weight: 600; }
.disponibili__elo { font-variant-numeric: tabular-nums; font-weight: 600; }

/* ---------- movimento ---------- */
/* chi esce scivola fuori a destra: niente barra orizzontale mentre passa */
.disponibili__elenco { position: relative; overflow-x: hidden; }
.disponibile-move { transition: transform var(--dur-long) var(--ease-out); }
.disponibile-leave-active { position: absolute; left: 0; right: 0; transition: transform var(--dur-short) var(--ease-in); }
.disponibile-leave-to { transform: translateX(110%); }
</style>
