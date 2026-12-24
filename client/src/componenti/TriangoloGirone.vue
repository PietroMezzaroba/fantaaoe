<script setup>
// Gli incontri di un girone da tre squadre: ogni angolo è una squadra, ogni lato l'incontro tra le due che unisce.
import { computed } from 'vue'

const props = defineProps({ lettera: { type: String, required: true }, squadre: { type: Array, required: true } }) // [{ posto, nome }] × 3
const ANGOLI = [{ x: 160, y: 24 }, { x: 58, y: 190 }, { x: 262, y: 190 }]
const LATI = [[0, 1], [1, 2], [2, 0]]

const corto = (nome) => nome.replace(/^Team /, '')
const lati = LATI.map(([a, b]) => ({ a: ANGOLI[a], b: ANGOLI[b], x: (ANGOLI[a].x + ANGOLI[b].x) / 2, y: (ANGOLI[a].y + ANGOLI[b].y) / 2 }))
const descrizione = computed(() =>
  `Incontri del girone ${props.lettera}, tutti da giocare: ${LATI.map(([a, b]) => `${corto(props.squadre[a].nome)} contro ${corto(props.squadre[b].nome)}`).join(', ')}.`)
</script>

<template>
  <svg class="tri" viewBox="0 0 320 216" role="img" :aria-label="descrizione">
    <line v-for="(l, i) in lati" :key="`l${i}`" class="tri__lato" :x1="l.a.x" :y1="l.a.y" :x2="l.b.x" :y2="l.b.y" />
    <g v-for="(l, i) in lati" :key="`e${i}`">
      <rect class="tri__sfondo" :x="l.x - 36" :y="l.y - 11" width="72" height="22" />
      <text class="tri__stato" :x="l.x" :y="l.y + 4">da giocare</text>
    </g>
    <g v-for="(s, i) in squadre" :key="s.posto">
      <rect class="tri__squadra" :x="ANGOLI[i].x - 56" :y="ANGOLI[i].y - 22" width="112" height="44" rx="4" />
      <text class="tri__posto" :x="ANGOLI[i].x" :y="ANGOLI[i].y - 6">{{ s.posto }}</text>
      <text class="tri__nome" :x="ANGOLI[i].x" :y="ANGOLI[i].y + 12">{{ corto(s.nome) }}</text>
    </g>
  </svg>
</template>

<style scoped>
.tri { display: block; width: 100%; max-width: 24rem; margin: var(--space-xs) auto var(--space-md); }
.tri text { text-anchor: middle; font-family: var(--font-body); }
.tri__lato { stroke: var(--color-accent); stroke-width: 2; }
.tri__sfondo { fill: var(--color-paper-2); }
.tri__stato { font-size: 12.5px; fill: var(--color-ink-2); }
.tri__squadra { fill: var(--color-paper-3); stroke: var(--color-rule-2); }
.tri__posto { font-size: 11.5px; fill: var(--color-muted); }
.tri__nome { font-size: 15px; font-weight: 600; fill: var(--color-ink); }
</style>
