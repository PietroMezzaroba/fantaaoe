<script setup>
// Pagina dell'asta: pulsanti d'accesso (per ruolo) e finestre delle squadre.
import { ref, computed, onMounted } from 'vue'
import { api } from '../api.js'
import { sessione } from '../sessione.js'
import FinestreSquadre from '../componenti/FinestreSquadre.vue'

// chi vede quale pulsante: capitani -> "Inizia l'asta", streamer -> "Gestisci l'asta" (solo il ruolo esatto, admin escluso)
// il pulsante "Inizia l'asta" compare solo ad asta attiva (stato_globale_asta = 'asta attiva')
// e le rose si mostrano solo da lì in poi: prima l'asta non c'è
const astaAttiva = ref(false)
const statoLetto = ref(false)
onMounted(async () => {
  try {
    astaAttiva.value = (await api('asta/stato')).attiva
  } catch {
    astaAttiva.value = false
  } finally {
    statoLetto.value = true
  }
})
const eCapitano = computed(() => astaAttiva.value && sessione.autenticato && sessione.ruoli.includes('capitano'))
const eStreamer = computed(() => sessione.autenticato && sessione.ruoli.includes('streamer'))
</script>

<template>
  <div class="testa-pagina">
    <h1>Asta</h1>
  </div>

  <div v-if="statoLetto && !astaAttiva" class="avviso" role="status">
    <strong>L'asta non è ancora iniziata.</strong>
    <span>Le iscrizioni chiudono il 13 dicembre 2026; l'asta dei capitani si tiene il 21 o il 23 dicembre. Le rose compariranno qui da quel giorno.</span>
    <p class="muto piccolo">
      Intanto: <RouterLink to="/iscritti">chi si è già iscritto</RouterLink> · <RouterLink to="/classifica">classifica</RouterLink>
    </p>
  </div>

  <div v-if="eCapitano || eStreamer" class="azioni-asta">
    <RouterLink v-if="eCapitano" to="/asta/inizia" class="btn azioni-asta__btn">Inizia l'asta</RouterLink>
    <RouterLink v-if="eStreamer" to="/asta/gestisci" class="btn azioni-asta__btn">Gestisci l'asta</RouterLink>
  </div>


  <FinestreSquadre v-if="astaAttiva" />
</template>

<style scoped>
/* pulsanti larghi in cima alla pagina, uno accanto all'altro a dividersi la larghezza */
.azioni-asta { display: flex; gap: var(--space-md); margin-bottom: var(--space-lg, 1.5rem); }
.azioni-asta__btn { flex: 1 1 0; justify-content: center; padding-block: var(--space-md); font-size: var(--text-lg); }
</style>
