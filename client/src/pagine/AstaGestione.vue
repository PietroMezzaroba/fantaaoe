<script setup>
// "Gestisci l'asta" (streamer): copia di "Inizia l'asta" (AstaCapitano.vue), da modificare. Pagina a tutta larghezza divisa in due metà affiancate (50% ciascuna). Metà sinistra: le finestre delle squadre.
import FinestreSquadre from '../componenti/FinestreSquadre.vue'
import GiocatoriDisponibili from '../componenti/GiocatoriDisponibili.vue'
import PuntateCapitani from '../componenti/PuntateCapitani.vue'
import { ref, watch } from 'vue'

// la lista dei giocatori si può chiudere per dare più spazio alle squadre; la scelta resta nel browser
const nascosti = ref(localStorage.getItem('fantaage_asta_giocatori_nascosti') === '1')
watch(nascosti, (v) => localStorage.setItem('fantaage_asta_giocatori_nascosti', v ? '1' : '0'))
</script>

<template>
  <div class="asta-capitano" :class="{ 'asta-capitano--senza-lista': nascosti }">
    <section class="asta-capitano__meta" aria-label="Squadre">
      <FinestreSquadre quattro streamer />
    </section>
    <section class="asta-capitano__meta" aria-label="Giocatori">
      <div class="asta-capitano__disponibili">
        <button type="button" class="asta-capitano__lista btn btn--linea btn--sm" :aria-expanded="!nascosti" aria-controls="lista-giocatori"
          :title="nascosti ? 'Mostra la lista dei giocatori' : 'Nascondi la lista dei giocatori per allargare le squadre'" @click="nascosti = !nascosti">
          {{ nascosti ? 'Giocatori ›' : '‹ Nascondi giocatori' }}
        </button>
        <div v-show="!nascosti" id="lista-giocatori" class="asta-capitano__elenco">
          <GiocatoriDisponibili />
        </div>
      </div>
      <div class="asta-capitano__puntate">
        <PuntateCapitani :offerte="false" streamer />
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
.asta-capitano__puntate { flex: 1 1 0; min-width: 0; height: 100%; min-height: 0; }
/* lo spazio dei giocatori occupa il 30% della larghezza della colonna destra (il suo contenitore), a partire dal bordo sinistro */
.asta-capitano__disponibili { flex: 0 0 30%; height: 100%; min-height: 0; display: flex; flex-direction: column; gap: var(--space-xs); }
.asta-capitano__lista { align-self: flex-start; }
.asta-capitano__elenco { flex: 1 1 auto; min-height: 0; }
/* lista chiusa: le squadre prendono due terzi della larghezza e il bottone resta in una striscia stretta */
.asta-capitano--senza-lista { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
.asta-capitano--senza-lista .asta-capitano__disponibili { flex: 0 0 auto; }
.asta-capitano--senza-lista .asta-capitano__lista { writing-mode: vertical-rl; transform: rotate(180deg); padding-block: var(--space-sm); }
</style>
