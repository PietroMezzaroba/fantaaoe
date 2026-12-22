<script setup>
// Prova dei tasti dell'offerta nella pagina "Come si fa": stessi numeri e stessi tempi dell'asta, ma tutto nel browser.
// Non chiama il server e non tocca niente: l'altro capitano è finto e rilancia due volte.
import { ref, computed, onBeforeUnmount } from 'vue'

const PRIMA = 14
const TEMPO_CHIAMATA = 30
const TEMPO_RILANCIO = 15
const RILANCI_ALTRO = 2
const MASSIMO = 392

const stato = ref('ferma') // ferma | corso | finita
const massima = ref(PRIMA)
const mia = ref(false)
const secondi = ref(TEMPO_CHIAMATA)
const importo = ref('')
const autogol = ref(false) // ha rilanciato quando stava già vincendo
let rimasti = 0
let orologio = null
let risposta = null

function ferma() {
  clearInterval(orologio)
  clearTimeout(risposta)
}
function avvia() {
  ferma()
  stato.value = 'corso'
  massima.value = PRIMA
  mia.value = false
  autogol.value = false
  importo.value = ''
  secondi.value = TEMPO_CHIAMATA
  rimasti = RILANCI_ALTRO
  orologio = setInterval(() => {
    secondi.value--
    if (secondi.value <= 0) {
      ferma()
      stato.value = 'finita'
    }
  }, 1000)
}
function offri(n) {
  if (stato.value !== 'corso' || !Number.isInteger(n) || n <= massima.value || n > MASSIMO) return
  autogol.value = mia.value
  massima.value = n
  mia.value = true
  importo.value = ''
  secondi.value = TEMPO_RILANCIO
  clearTimeout(risposta)
  if (rimasti > 0 && n < MASSIMO) {
    risposta = setTimeout(() => {
      rimasti--
      massima.value++
      mia.value = false
      autogol.value = false
      secondi.value = TEMPO_RILANCIO
    }, 3500)
  }
}
onBeforeUnmount(ferma)

const valido = computed(() => Number.isInteger(importo.value) && importo.value > massima.value && importo.value <= MASSIMO)
const messaggio = computed(() => {
  if (stato.value === 'ferma') return 'Un altro capitano ha chiamato un giocatore a 14 Berlu. Tu lo vuoi.'
  if (stato.value === 'finita') return mia.value ? `Aggiudicato: è tuo per ${massima.value} Berlu.` : `È andato all'altro capitano per ${massima.value} Berlu.`
  if (autogol.value) return `Vincevi già: hai alzato il prezzo a te stesso, ora paghi ${massima.value}.`
  if (mia.value) return 'La più alta è la tua. Adesso non premere niente e aspetta.'
  return massima.value === PRIMA ? 'Rilancia: premi uno dei tre numeri.' : "L'altro capitano ha rilanciato. Vai avanti o lascia perdere?"
})
</script>

<template>
  <section class="prova" aria-labelledby="prova-titolo">
    <div class="prova__testa">
      <h2 id="prova-titolo">Prova i tasti</h2>
      <span class="muto piccolo">Qui non compri nessuno</span>
    </div>
    <div class="prova__numeri">
      <p><span class="prova__etichetta">Puntata massima</span><span class="prova__massima">{{ massima }}</span> <span class="prova__di">{{ mia ? 'tua' : 'di un altro' }}</span></p>
      <p class="prova__tempo" :class="{ urgente: stato === 'corso' && secondi < 5 }" role="timer" aria-label="Secondi rimasti">{{ secondi }}<small> s</small></p>
    </div>
    <p class="prova__messaggio" :class="{ male: autogol }" role="status">{{ messaggio }}</p>
    <button v-if="stato !== 'corso'" type="button" class="btn btn--grande prova__via" @click="avvia">{{ stato === 'ferma' ? 'Comincia la prova' : 'Riprova' }}</button>
    <template v-else>
      <div class="prova__rialzi">
        <button v-for="n in [1, 3, 5]" :key="n" type="button" class="btn btn--grande" :disabled="massima + n > MASSIMO" :aria-label="`Offri ${massima + n}, cioè più ${n}`" @click="offri(massima + n)">{{ massima + n }}</button>
      </div>
      <form class="prova__libera" @submit.prevent="offri(importo)">
        <input v-model.number="importo" type="number" inputmode="numeric" step="1" :min="massima + 1" :max="MASSIMO" class="campo" :placeholder="`da ${massima + 1} a ${MASSIMO}`" aria-label="Importo dell'offerta di prova" />
        <button type="submit" class="btn" :disabled="!valido">Ok</button>
      </form>
    </template>
  </section>
</template>

<style scoped>
.prova { display: grid; gap: var(--space-md); padding: var(--space-md); background: var(--color-paper-2); border: var(--rule-hair) solid var(--color-rule-2); border-radius: var(--radius-card); }
.prova p { margin: 0; }
.prova__testa { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0 var(--space-md); }
.prova__testa h2 { margin: 0; font-size: var(--text-xl); font-weight: 600; }
.prova__numeri { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.prova__massima { display: inline-block; min-width: 2.4em; margin-right: var(--space-xs); padding: 2px var(--space-xs); text-align: center; border-radius: var(--radius-card); background: oklch(58% 0.2 25); color: white; font-weight: 700; font-size: var(--text-xl); font-variant-numeric: tabular-nums; }
.prova__etichetta { display: block; margin-bottom: var(--space-2xs); font-size: var(--text-sm); color: var(--color-muted); }
.prova__di { white-space: nowrap; }
.prova__tempo { min-width: 3.2rem; text-align: right; white-space: nowrap; font-size: var(--text-3xl); font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }
.prova__tempo small { font-size: var(--text-md); font-weight: 400; color: var(--color-muted); }
.prova__tempo.urgente { color: var(--color-error); }
.prova__messaggio { min-height: 3em; color: var(--color-ink); }
.prova__messaggio.male { color: var(--color-error); }
.prova__via { justify-self: start; }
.prova__rialzi { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-sm); }
.prova__rialzi .btn { padding-inline: 0; justify-content: center; font-variant-numeric: tabular-nums; }
.prova__libera { display: flex; gap: var(--space-sm); }
.prova__libera .campo { flex: 1 1 auto; min-width: 0; min-height: 44px; padding-inline: var(--space-sm); background: var(--color-paper); color: var(--color-ink); border: var(--rule-hair) solid var(--color-rule-2); border-radius: var(--radius-card); }
</style>
