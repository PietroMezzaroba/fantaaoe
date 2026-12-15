<script setup>
// «La tua pagina»: il candidato capitano vede qui la data dell'asta, o il link per dire quali sere può.
// Per tutti gli altri non c'è niente. Gli admin hanno già il bottone in «Da fare come admin».
import { ref, computed, onMounted } from 'vue'
import { api } from '../../api.js'

const dati = ref(null)
onMounted(async () => { dati.value = await api('capitani').catch(() => null) })

const io = computed(() => (dati.value?.candidato ? dati.value.candidati.find((c) => c.idDiscord === dati.value.io) : null))
const visibile = computed(() => io.value && (io.value.capitano || io.value.risposta !== 'no'))
const daSegnare = computed(() => (io.value ? dati.value.date.filter((d) => !io.value.sere[d]).length : 0))
const lungo = (iso) => new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${iso}T12:00:00`))
</script>

<template>
  <p v-if="visibile && (dati.dataAsta || dati.date.length)" class="io-turno">
    <span v-if="dati.dataAsta">L'asta è {{ lungo(dati.dataAsta) }}.</span>
    <span v-else-if="daSegnare">Per scegliere la data dell'asta {{ daSegnare === 1 ? 'manca la tua risposta su una sera' : `mancano le tue risposte su ${daSegnare} sere` }}.</span>
    <span v-else>Hai segnato tutte le sere per l'asta. La data non è ancora decisa.</span>
    <RouterLink to="/capitani" class="btn" :class="{ 'btn--linea': dati.dataAsta || !daSegnare }">{{ dati.dataAsta || !daSegnare ? 'Vedi le tue sere' : 'Segna le sere' }}</RouterLink>
  </p>
</template>
