<script setup>
// "Inizia l'asta": pagina a tutta larghezza divisa in due metà affiancate (50% ciascuna). Metà sinistra: le finestre delle squadre.
import FinestreSquadre from '../componenti/FinestreSquadre.vue'
import GiocatoriDisponibili from '../componenti/GiocatoriDisponibili.vue'
import PuntateCapitani from '../componenti/PuntateCapitani.vue'
import PromemoriaCapitano from '../componenti/PromemoriaCapitano.vue'
import { ref, watch } from 'vue'

// la lista dei giocatori si può chiudere per dare più spazio alle squadre; la scelta resta nel browser
const nascosti = ref(localStorage.getItem('fantaage_asta_giocatori_nascosti') === '1')
watch(nascosti, (v) => localStorage.setItem('fantaage_asta_giocatori_nascosti', v ? '1' : '0'))
</script>

<template>
  <div class="asta-capitano" :class="{ 'asta-capitano--senza-lista': nascosti }">
    <section class="asta-capitano__meta" aria-label="Squadre">
      <FinestreSquadre quattro />
    </section>
    <section class="asta-capitano__meta" aria-label="Giocatori">
      <div class="asta-capitano__disponibili">
        <button type="button" class="asta-capitano__lista btn btn--linea btn--sm" :aria-expanded="!nascosti" aria-controls="lista-giocatori"
          :title="nascosti ? 'Mostra la lista dei giocatori' : 'Nascondi la lista dei giocatori per allargare le squadre'" @click="nascosti = !nascosti">
          {{ nascosti ? 'Mostra giocatori ›' : '‹ Nascondi giocatori' }}
        </button>
        <div v-show="!nascosti" id="lista-giocatori" class="asta-capitano__elenco">
          <GiocatoriDisponibili chiamabile />
        </div>
      </div>
      <div class="asta-capitano__puntate">
        <PromemoriaCapitano />
        <div class="asta-capitano__offerte"><PuntateCapitani /></div>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* tutta la larghezza; l'altezza è quella dello schermo sotto la barra, divisa in due colonne uguali (ognuna scorre per conto suo) */
.asta-capitano {
  display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-md);
  height: calc(100dvh - 5rem); min-height: 30rem; padding: var(--space-md);
}
.asta-capitano__meta { min-height: 0; overflow: auto; }
.asta-capitano__meta:last-child { display: flex; gap: var(--space-md); }
.asta-capitano__puntate { flex: 1 1 0; min-width: 0; height: 100%; min-height: 0; display: flex; flex-direction: column; gap: var(--space-xs); }
.asta-capitano__offerte { flex: 1 1 auto; min-height: 0; }
/* lo spazio dei giocatori occupa il 30% della larghezza della colonna destra (il suo contenitore), a partire dal bordo sinistro */
.asta-capitano__disponibili { flex: 0 0 30%; height: 100%; min-height: 0; display: flex; flex-direction: column; gap: var(--space-xs); }
/* il tasto occupa tutta la larghezza della colonna dei giocatori */
.asta-capitano__lista { align-self: stretch; }
.asta-capitano__elenco { flex: 1 1 auto; min-height: 0; }
/* lista chiusa: le squadre prendono due terzi della larghezza e il bottone resta in una striscia stretta */
.asta-capitano--senza-lista { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
.asta-capitano--senza-lista .asta-capitano__disponibili { flex: 0 0 3.5rem; }
/* lista chiusa: il tasto diventa una striscia verticale alta quanto la colonna, con la scritta bene in vista */
.asta-capitano--senza-lista .asta-capitano__lista {
  flex: 1 1 auto; align-self: stretch; min-height: 0; height: auto;
  writing-mode: vertical-rl; transform: rotate(180deg); padding: var(--space-md) var(--space-xs);
  font-size: var(--text-md, 1rem); font-weight: 600; letter-spacing: 0.04em; white-space: nowrap;
}
/* schermi stretti (portatili piccoli, tablet, telefoni): prima le puntate con i tasti per offrire e i giocatori, sotto le squadre; scorre la pagina */
@media (max-width: 1300px) {
  .asta-capitano, .asta-capitano--senza-lista { grid-template-columns: minmax(0, 1fr); height: auto; min-height: 0; }
  .asta-capitano__meta { overflow: visible; }
  .asta-capitano__meta:last-child { order: -1; }
  .asta-capitano__puntate { height: auto; }
  .asta-capitano__disponibili { position: relative; flex: 0 0 19rem; height: auto; min-height: 30rem; }
  .asta-capitano__elenco { position: relative; }
  .asta-capitano__elenco > :deep(.disponibili) { position: absolute; inset: 0; }
}
@media (max-width: 820px) {
  .asta-capitano { padding: var(--space-sm); }
  .asta-capitano__meta:last-child { flex-direction: column-reverse; }
  .asta-capitano__puntate { flex: 0 0 auto; }
  .asta-capitano__disponibili { flex: 0 0 auto; min-height: 0; height: 24rem; }
  .asta-capitano--senza-lista .asta-capitano__disponibili { flex: 0 0 auto; height: auto; }
  .asta-capitano--senza-lista .asta-capitano__lista { writing-mode: horizontal-tb; transform: none; padding: var(--space-xs) var(--space-md); }
}
</style>
