<script setup>
// Pagina pubblica dell'asta: mentre è in corso chiunque (anche senza accesso) vede in diretta chi è all'asta, le puntate,
// il timer, i giocatori ancora liberi e le rose che si riempiono, ma non può fare offerte. Finita l'asta restano le rose.
// Capitani e streamer hanno in più il pulsante per la loro pagina operativa.
import { computed } from 'vue'
import { sessione, puoEntrare } from '../sessione.js'
import { statoAsta, giornoAsta } from '../statoAsta.js'
import FinestreSquadre from '../componenti/FinestreSquadre.vue'
import GiocatoriDisponibili from '../componenti/GiocatoriDisponibili.vue'
import PuntateCapitani from '../componenti/PuntateCapitani.vue'
import ChatAsta from '../componenti/ChatAsta.vue'

// capitani -> "Entra e fai offerte" (solo ad asta attiva), streamer -> "Gestisci l'asta" (solo il ruolo esatto, admin escluso)
const eCapitano = computed(() => statoAsta.attiva && sessione.autenticato && sessione.ruoli.includes('capitano'))
const haPiano = computed(() => !statoAsta.finita && sessione.autenticato && puoEntrare('capitano'))
const eStreamer = computed(() => sessione.autenticato && sessione.ruoli.includes('streamer'))
</script>

<template>
  <div class="testa-pagina">
    <h1>Asta</h1>
    <p v-if="statoAsta.attiva">L'asta è in corso. La pagina si aggiorna da sola.</p>
    <p v-else-if="statoAsta.finita">L'asta è finita: queste sono le rose.</p>
  </div>

  <div v-if="statoAsta.letto && !statoAsta.attiva && !statoAsta.finita" class="avviso" role="status">
    <strong>L'asta non è ancora iniziata.</strong>
    <span v-if="giornoAsta">Si tiene {{ giornoAsta }}. Quando parte la vedi qui in diretta, anche senza accedere.</span>
    <span v-else>Il giorno è ancora da fissare. Quando parte la vedi qui in diretta, anche senza accedere.</span>
    <p class="muto piccolo">
      Intanto: <RouterLink to="/iscritti">gli iscritti</RouterLink> · <RouterLink to="/classifica">classifica</RouterLink>
    </p>
  </div>

  <div v-if="eCapitano || eStreamer || haPiano" class="azioni-asta">
    <RouterLink v-if="eCapitano" to="/asta/inizia" class="btn azioni-asta__btn">Entra e fai offerte</RouterLink>
    <RouterLink v-if="haPiano" to="/asta/piano" class="btn azioni-asta__btn" :class="{ 'btn--linea': eCapitano }">Il tuo piano</RouterLink>
    <RouterLink v-if="eStreamer" to="/asta/gestisci" class="btn azioni-asta__btn">Gestisci l'asta</RouterLink>
  </div>

  <div v-if="statoAsta.attiva" class="spettatori">
    <PuntateCapitani :offerte="false" spettatore />
    <div class="spettatori__chat"><ChatAsta /></div>
    <div class="spettatori__liberi"><GiocatoriDisponibili spettatore /></div>
  </div>
  <FinestreSquadre v-if="statoAsta.attiva || statoAsta.finita" spettatore />
</template>

<style scoped>
/* pulsanti larghi in cima alla pagina, uno accanto all'altro a dividersi la larghezza */
.azioni-asta { display: flex; flex-wrap: wrap; gap: var(--space-md); margin-bottom: var(--space-lg); }
.azioni-asta__btn { flex: 1 1 12rem; justify-content: center; padding-block: var(--space-md); font-size: var(--text-lg); }
/* puntate a sinistra, poi chat e giocatori liberi alti quanto le puntate (scorrono dentro). Su schermi medi la chat va sotto,
   a tutta larghezza; sul telefono puntate, chat e giocatori uno sotto l'altro */
.spettatori { display: grid; grid-template-columns: minmax(0, 1fr) minmax(17rem, 21rem) minmax(14rem, 17rem); gap: var(--space-md); margin-bottom: var(--space-lg); }
.spettatori__liberi, .spettatori__chat { position: relative; min-height: 24rem; }
.spettatori__liberi > :deep(.disponibili), .spettatori__chat > :deep(.chat) { position: absolute; inset: 0; }
@media (max-width: 1180px) {
  .spettatori { grid-template-columns: minmax(0, 1fr) minmax(16rem, 22rem); }
  .spettatori__chat { order: 1; grid-column: 1 / -1; min-height: 0; height: 20rem; }
}
@media (max-width: 820px) {
  .spettatori { grid-template-columns: minmax(0, 1fr); }
  .spettatori__chat { order: 0; height: 22rem; }
  .spettatori__liberi { min-height: 0; height: 20rem; }
}
</style>
