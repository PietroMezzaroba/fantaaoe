<script setup>
// /partite: le partite del torneo. Per ora è vuota: lo storico dei TG Dito sta in /storico (Storico.vue).
import { DATE_GIRONI } from '../gironi.js'
</script>

<template>
  <div class="testa-pagina">
    <h1>Partite</h1>
    <p>Qui troverai le partite del torneo. I gironi si giocano {{ DATE_GIRONI }}.</p>
  </div>
  <div class="avviso">
    <strong>Non c'è ancora nessuna partita</strong>
    <RouterLink to="/gironi" class="btn">Guarda i gironi</RouterLink>
    <RouterLink to="/storico" class="piccolo">Cerchi i TG Dito? Lo storico è qui</RouterLink>
  </div>
</template>
