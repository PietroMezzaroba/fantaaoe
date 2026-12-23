<script setup>
// Griglia delle sere libere: righe = giocatori, colonne = giorni, in fondo quanti possono.
// La usano il capitano per la sua squadra (/io) e admin e streamer per tutte (/disponibilita).
// Gli stili .io-disp stanno in LaTuaPagina.vue.
defineProps({
  giocatori: { type: Array, required: true }, // [{ nome, sere: { 'YYYY-MM-DD': stato } }]
  giorni: { type: Array, required: true }, // da prossimiGiorni()
  migliore: { type: String, default: null }, // iso della sera da evidenziare
  titolo: { type: String, default: 'Disponibilità della squadra nei prossimi 14 giorni' },
})
const etichetta = { disponibile: 'disponibile', forse: 'forse', indisponibile: 'non può' }
const dice = (g, d) => etichetta[g.sere[d.iso]] || 'non segnato'
</script>

<template>
  <div>
    <div class="io-disp-scorri" tabindex="0" role="region" :aria-label="titolo">
      <table class="io-disp">
        <caption class="visually-hidden">{{ titolo }}</caption>
        <thead>
          <tr>
            <th scope="col"><span class="visually-hidden">Giocatore</span></th>
            <th v-for="d in giorni" :key="d.iso" scope="col" :class="{ 'io-disp--we': d.weekend }" :title="d.lungo">{{ d.breve }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(g, i) in giocatori" :key="i">
            <th scope="row" :title="g.nome">{{ g.nome }}</th>
            <td v-for="d in giorni" :key="d.iso" :class="{ 'io-disp--we': d.weekend }">
              <span
                class="io-disp__cella"
                :class="'io-disp__cella--' + (g.sere[d.iso] || 'vuoto')"
                role="img"
                :aria-label="`${g.nome}, ${d.lungo}: ${dice(g, d)}`"
                :title="`${d.lungo}: ${dice(g, d)}`"
              ></span>
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" class="muto piccolo">Disponibili</th>
            <td v-for="d in giorni" :key="d.iso" class="num piccolo" :class="{ 'io-disp--we': d.weekend, 'io-disp--migliore': migliore === d.iso }">
              {{ giocatori.filter((g) => g.sere[d.iso] === 'disponibile').length || '' }}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
    <p class="io-legenda muto piccolo">
      <span><span class="io-disp__cella io-disp__cella--disponibile"></span> disponibile</span>
      <span><span class="io-disp__cella io-disp__cella--forse"></span> forse</span>
      <span><span class="io-disp__cella io-disp__cella--indisponibile"></span> non può</span>
      <span><span class="io-disp__cella io-disp__cella--vuoto"></span> non segnato</span>
    </p>
  </div>
</template>
