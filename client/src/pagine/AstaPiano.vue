<script setup>
// "Il tuo piano": dove il capitano si prepara all'asta e tiene il conto mentre va avanti.
// Per ogni giocatore la stima del prezzo e il tetto che il capitano si dà; sopra, i suoi Berlu e quanto ne impegna il piano.
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { ascoltaAsta } from '../astaLive.js'
import { moneta, caricaValuta } from '../valuta.js'
import { statoAsta } from '../statoAsta.js'
import { piano, conto, caricaPiano, impostaTetto, testoStima } from '../pianoAsta.js'
import StatoDati from '../componenti/StatoDati.vue'
import NumeroVivo from '../componenti/NumeroVivo.vue'

const caricamento = ref(true)
async function carica() {
  caricamento.value = !piano.caricato
  await caricaPiano()
  caricamento.value = false
}
let smetti = () => {}
onMounted(() => {
  caricaValuta()
  carica()
  smetti = ascoltaAsta({ suEvento: (e) => ['acquisto', 'eliminato', 'stato'].includes(e.tipo) && caricaPiano(), suRiconnesso: caricaPiano })
})
onBeforeUnmount(() => smetti())

const cerca = ref('')
const soloPiano = ref(false)
const normalizza = (t) => t.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
// chi è già stato comprato resta in elenco solo se era nel piano
const righe = computed(() => {
  const q = normalizza(cerca.value.trim())
  return piano.righe.filter((r) => {
    const nelPiano = piano.tetti[r.nome] != null
    return (!r.preso || nelPiano) && (!soloPiano.value || nelPiano) && (!q || normalizza(r.nome).includes(q))
  })
})

const scelti = computed(() => piano.righe.filter((r) => !r.preso && piano.tetti[r.nome] != null))
const impegnati = computed(() => scelti.value.reduce((t, r) => t + piano.tetti[r.nome], 0))
const riassunto = computed(() => {
  const n = scelti.value.length
  if (!n) return 'Scrivi accanto a un giocatore il massimo che vuoi spendere: entra nel tuo piano.'
  const testa = `${n} ${n === 1 ? 'giocatore' : 'giocatori'} nel piano, ${impegnati.value} ${moneta.nome} in tutto.`
  const { credito, posti } = conto.value
  if (n > posti) return `${testa} Ti ${posti === 1 ? 'resta un posto' : `restano ${posti} posti`}: gli altri sono riserve.`
  const altri = posti - n
  const avanzo = credito - impegnati.value
  if (avanzo < altri) return `${testa} È troppo: hai ${credito} ${moneta.nome}${altri ? ` e devi tenerne 1 per ogni altro posto (${altri})` : ''}.`
  if (!altri) return `${testa} Squadra completa, ne avanzano ${avanzo}.`
  return `${testa} Per ${altri === 1 ? "l'altro posto" : `gli altri ${altri} posti`} ne restano ${avanzo}, circa ${Math.floor(avanzo / altri)} a testa.`
})
const scrivi = (r, e) => impostaTetto(r.nome, e.target.value === '' ? null : Number(e.target.value))
</script>

<template>
  <div class="testa-pagina">
    <h1>Il tuo piano</h1>
    <p>Quanto può costare ogni giocatore e fin dove vuoi arrivare tu. Le stime si aggiornano a ogni acquisto.</p>
  </div>

  <StatoDati :caricamento="caricamento" :errore="piano.caricato ? '' : piano.errore" :vuoto="!piano.righe.length" :righe="8" testo-vuoto="Non ci sono ancora giocatori." @riprova="carica">
    <dl class="misure">
      <div class="misura"><dt>{{ moneta.nome }} rimasti</dt><dd class="segnale"><NumeroVivo :valore="conto.credito" /></dd></div>
      <div class="misura"><dt>Posti da riempire</dt><dd><NumeroVivo :valore="conto.posti" /></dd></div>
      <div class="misura"><dt>Offerta massima adesso</dt><dd><NumeroVivo :valore="conto.massimo" /></dd><small>tenendo 1 per ogni altro posto</small></div>
      <div class="misura"><dt>Media per posto</dt><dd><NumeroVivo :valore="conto.media" /></dd></div>
    </dl>

    <p class="avviso-riga" role="status">{{ riassunto }}</p>
    <RouterLink v-if="statoAsta.attiva" to="/asta/inizia" class="btn piano__asta">Torna all'asta</RouterLink>

    <div class="strumenti">
      <label class="visually-hidden" for="cerca-piano">Cerca giocatore</label>
      <input id="cerca-piano" v-model="cerca" class="cerca" type="search" autocomplete="off" placeholder="Cerca un giocatore" />
      <label class="piano__solo"><input v-model="soloPiano" type="checkbox" /> Solo il mio piano</label>
    </div>

    <div v-if="righe.length" class="tabella">
      <table>
        <caption class="visually-hidden">Giocatori all'asta con stima e tetto</caption>
        <thead>
          <tr>
            <th scope="col">Giocatore</th>
            <th scope="col" class="num">ELO</th>
            <th scope="col" class="num nascondi-stretto">Fascia</th>
            <th scope="col" class="num">Stima</th>
            <th scope="col" class="num">Il tuo tetto</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in righe" :key="r.nome" :class="{ 'piano--scelto': piano.tetti[r.nome] != null && !r.preso, 'piano--preso': r.preso && !r.preso.mio }">
            <td class="nome">{{ r.nome }}</td>
            <td class="num">{{ r.elo }}</td>
            <td class="num tenue nascondi-stretto">{{ r.fascia ?? '—' }}</td>
            <td class="num piano__stima">{{ r.preso ? '—' : testoStima(r) }}</td>
            <td class="num">
              <span v-if="r.preso" class="piccolo">{{ r.preso.mio ? 'Tuo' : r.preso.da }}, {{ r.preso.costo }}</span>
              <input v-else class="piano__tetto" type="number" inputmode="numeric" min="1" step="1" :value="piano.tetti[r.nome] ?? ''" :aria-label="`Il tuo tetto per ${r.nome}`" @change="scrivi(r, $event)" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-else class="muto">{{ soloPiano && !cerca ? 'Il piano è vuoto.' : 'Nessun giocatore trovato.' }}</p>

    <div class="piano__note muto piccolo">
      <p>Il piano resta in questo browser: non lo vede nessun altro e non passa da un dispositivo all'altro.</p>
      <p>Le stime vengono dagli ELO (iscrizione, 1v1 e squadre di oggi, TG Dito) e dai {{ moneta.nome }} che restano a tutti, non da aste passate. Conta più l'ordine della cifra. Il metodo è di mordicchiotto, che è anche tra i giocatori all'asta.</p>
    </div>
  </StatoDati>
</template>

<style scoped>
.piano__asta { margin-bottom: var(--space-lg); }
.piano__solo { display: inline-flex; align-items: center; gap: var(--space-xs); min-height: 44px; color: var(--color-ink-2); font-size: var(--text-sm); cursor: pointer; }
.piano__solo input { width: 1.1rem; height: 1.1rem; accent-color: var(--color-accent); }
.piano__tetto {
  width: 5rem; min-height: 40px; padding: 0 var(--space-xs); font: inherit; font-variant-numeric: tabular-nums; text-align: right; color: var(--color-ink);
  background: var(--color-paper-2); border: var(--rule-hair) solid var(--color-rule-2); border-radius: var(--radius-card);
}
.piano__tetto:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 1px; }
.misura { align-content: start; }
.piano--scelto .nome { color: var(--color-accent); font-weight: 600; }
.piano--scelto .piano__tetto { border-color: var(--color-accent); }
.piano--preso { color: var(--color-muted); }
.piano--preso .nome { text-decoration: line-through; }
.piano__stima { white-space: nowrap; }
/* telefono: i nomi lunghi vanno a capo, così il tetto resta sempre in vista */
@media (max-width: 560px) {
  .tabella th, .tabella td { padding-inline: var(--space-2xs); }
  .tabella th { white-space: normal; }
  .tabella .nome { overflow-wrap: anywhere; }
  .piano__tetto { width: 3.75rem; }
}
.piano__note { display: grid; gap: var(--space-xs); max-width: 70ch; margin-top: var(--space-lg); }
.piano__note p { margin: 0; }
</style>
