<script setup>
// Le tre facce di un'area che carica dati: caricamento (scheletro), errore (con riprova), vuoto.
// Quando i dati ci sono, mostra lo slot. La prima volta che arrivano, le righe delle tabelle entrano in cascata
// (movimento.css, [data-entrata]); quando i dati si aggiornano dopo, niente: entrano solo all'arrivo nella pagina.
import { ref, watch } from 'vue'
const props = defineProps({
  caricamento: Boolean,
  errore: String,
  vuoto: Boolean,
  righe: { type: Number, default: 8 },
  testoVuoto: { type: String, default: 'Qui non c\'è ancora niente.' },
})
defineEmits(['riprova'])

const entrata = ref(false)
let fatta = false
watch(
  () => props.caricamento,
  (carica) => {
    if (carica || fatta) return
    fatta = true
    entrata.value = true
    setTimeout(() => { entrata.value = false }, 1200)
  },
  { immediate: true },
)
</script>

<template>
  <div v-if="caricamento" class="scheletro" aria-busy="true" aria-label="Caricamento">
    <span v-for="i in righe" :key="i" :style="{ '--w': `${40 + ((i * 37) % 45)}%` }" />
  </div>
  <div v-else-if="errore" class="avviso" role="alert">
    <strong>Non riesco a leggere i dati.</strong>
    <span>Il server ha risposto: {{ errore }}. Di solito basta riprovare tra qualche secondo.</span>
    <button type="button" class="btn btn--linea" @click="$emit('riprova')">Riprova</button>
  </div>
  <div v-else-if="vuoto" class="avviso">
    <span>{{ testoVuoto }}</span>
    <slot name="vuoto" />
  </div>
  <div v-else class="stato-dati" :data-entrata="entrata ? '' : null"><slot /></div>
</template>
