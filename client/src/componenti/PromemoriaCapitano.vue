<script setup>
// Promemoria sopra le puntate, per chi offre: i suoi conti e, per il giocatore all'asta, stima e tetto del piano.
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { api } from '../api.js'
import { ascoltaAsta } from '../astaLive.js'
import { moneta, caricaValuta } from '../valuta.js'
import { piano, conto, caricaPiano, rigaDi, testoStima } from '../pianoAsta.js'

const puntate = ref(null)
async function leggi() {
  caricaPiano()
  try {
    puntate.value = await api('asta/puntate')
  } catch {
    /* resta quanto già mostrato: il prossimo evento lo aggiorna */
  }
}
let smetti = () => {}
onMounted(() => {
  caricaValuta()
  leggi()
  smetti = ascoltaAsta({ suEvento: (e) => {
    if (e.puntate) puntate.value = e.puntate
    if (['acquisto', 'eliminato', 'stato'].includes(e.tipo)) caricaPiano()
  }, suRiconnesso: leggi })
})
onBeforeUnmount(() => smetti())

const inAsta = computed(() => (puntate.value?.fase === 'fase di acquisto' ? puntate.value.giocatore : null))
const riga = computed(() => (inAsta.value ? rigaDi(inAsta.value) : null))
const tetto = computed(() => (inAsta.value ? piano.tetti[inAsta.value] ?? null : null))
// per superare la puntata di adesso bisognerebbe andare oltre il tetto
const oltre = computed(() => tetto.value != null && puntate.value.puntataMassima >= tetto.value)
</script>

<template>
  <section v-if="piano.caricato" class="promemoria" aria-label="I tuoi conti">
    <p class="promemoria__conti">
      <span><strong>{{ conto.credito }}</strong> {{ moneta.nome }}</span>
      <span><strong>{{ conto.posti }}</strong> {{ conto.posti === 1 ? 'posto' : 'posti' }}</span>
      <span v-if="conto.media !== null"><strong>{{ conto.media }}</strong> a posto</span>
      <RouterLink to="/asta/piano" class="promemoria__link">Il tuo piano</RouterLink>
    </p>
    <p v-if="riga" class="promemoria__ora" :class="{ oltre }">
      Stima <strong>{{ testoStima(riga) }}</strong><template v-if="tetto !== null">, {{ oltre ? 'raggiunto il tuo tetto' : 'il tuo tetto' }} <strong>{{ tetto }}</strong></template>
    </p>
    <p v-else class="promemoria__ora muto">Stima e tetto compaiono a ogni chiamata.</p>
  </section>
</template>

<style scoped>
.promemoria {
  display: grid; gap: var(--space-3xs); padding: var(--space-2xs) var(--space-sm); background: var(--color-paper-2);
  border: var(--rule-hair) solid var(--color-rule-2); border-radius: var(--radius-card); font-size: var(--text-sm); font-variant-numeric: tabular-nums;
}
.promemoria p { margin: 0; }
.promemoria__conti { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--space-sm); }
.promemoria__conti span { white-space: nowrap; color: var(--color-ink-2); }
.promemoria__conti strong { color: var(--color-ink); }
.promemoria__link { margin-left: auto; white-space: nowrap; }
.promemoria__ora.oltre, .promemoria__ora.oltre strong { color: var(--color-error); }
</style>
