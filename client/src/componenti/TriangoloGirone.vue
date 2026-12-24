<script setup>
// Gli incontri di un girone da tre squadre: ogni angolo è una squadra, ogni lato l'incontro tra le due che unisce.
// Sul lato: le partite vinte in tutto (il numero di ogni squadra sta accanto a lei), la prossima data o «da giocare».
import { computed } from 'vue'
import { incontro, nomeCorto } from '../gironi.js'

const props = defineProps({
  lettera: { type: String, required: true },
  squadre: { type: Array, required: true }, // [{ id, casella, nome }] × 3, nell'ordine del tabellone
  sfide: { type: Array, required: true },
})
const ANGOLI = [{ x: 160, y: 24 }, { x: 58, y: 190 }, { x: 262, y: 190 }]
const LATI = [[0, 1], [1, 2], [2, 0]]

// un punto del lato, da 0 (squadra a) a 1 (squadra b)
const lungo = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

const breve = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' })
const lati = computed(() => LATI.map(([a, b]) => {
  const i = incontro(props.squadre[a].id, props.squadre[b].id, props.sfide)
  const nomi = [a, b].map((x) => nomeCorto(props.squadre[x].nome))
  return {
    ...i,
    a: ANGOLI[a], b: ANGOLI[b], ...lungo(ANGOLI[a], ANGOLI[b], 0.5),
    conti: i.fatte ? [
      { n: i.vinteA, vince: i.vinteA > i.vinteB, ...lungo(ANGOLI[a], ANGOLI[b], 0.32) },
      { n: i.vinteB, vince: i.vinteB > i.vinteA, ...lungo(ANGOLI[a], ANGOLI[b], 0.68) },
    ] : [],
    scritta: i.fatte ? (i.fatte < i.totali ? `${i.fatte} di ${i.totali}` : 'finito') : i.prossima ? `dal ${breve.format(new Date(i.prossima))}` : 'da giocare',
    detto: i.fatte
      ? `${nomi[0]} ${i.vinteA}, ${nomi[1]} ${i.vinteB}, ${i.fatte} sfide giocate su ${i.totali}`
      : `${nomi.join(' contro ')}, ${i.prossima ? `dal ${breve.format(new Date(i.prossima))}` : 'da giocare'}`,
  }
}))
const descrizione = computed(() => `Incontri del girone ${props.lettera}: ${lati.value.map((l) => l.detto).join('; ')}.`)
</script>

<template>
  <svg class="tri" viewBox="0 0 320 216" role="img" :aria-label="descrizione">
    <line v-for="(l, i) in lati" :key="`l${i}`" class="tri__lato" :class="{ 'tri__lato--fatto': l.fatte }" :x1="l.a.x" :y1="l.a.y" :x2="l.b.x" :y2="l.b.y" />
    <g v-for="(l, i) in lati" :key="`e${i}`">
      <rect class="tri__sfondo" :x="l.x - (l.fatte ? 21 : 36)" :y="l.y - 12" :width="l.fatte ? 42 : 72" height="24" />
      <text class="tri__stato" :x="l.x" :y="l.y + 4">{{ l.scritta }}</text>
      <template v-for="(c, j) in l.conti" :key="j">
        <circle class="tri__sfondo" :cx="c.x" :cy="c.y" r="12" />
        <text class="tri__conto" :class="{ 'tri__conto--vince': c.vince }" :x="c.x" :y="c.y + 6">{{ c.n }}</text>
      </template>
    </g>
    <g v-for="(s, i) in squadre" :key="s.casella">
      <rect class="tri__squadra" :x="ANGOLI[i].x - 56" :y="ANGOLI[i].y - 22" width="112" height="44" rx="4" />
      <text class="tri__posto" :x="ANGOLI[i].x" :y="ANGOLI[i].y - 6">{{ s.casella }}</text>
      <text class="tri__nome" :x="ANGOLI[i].x" :y="ANGOLI[i].y + 12">{{ nomeCorto(s.nome) }}</text>
    </g>
  </svg>
</template>

<style scoped>
.tri { display: block; width: 100%; max-width: 24rem; margin: var(--space-xs) auto var(--space-md); }
.tri text { text-anchor: middle; font-family: var(--font-body); font-variant-numeric: tabular-nums; }
.tri__lato { stroke: var(--color-muted); stroke-width: 2; stroke-dasharray: 4 4; }
.tri__lato--fatto { stroke: var(--color-accent); stroke-dasharray: none; }
.tri__sfondo { fill: var(--color-paper-2); }
.tri__stato { font-size: 12.5px; fill: var(--color-ink-2); }
.tri__conto { font-size: 17px; font-weight: 600; fill: var(--color-ink); }
.tri__conto--vince { fill: var(--color-accent); }
.tri__squadra { fill: var(--color-paper-3); stroke: var(--color-rule-2); }
.tri__posto { font-size: 11.5px; fill: var(--color-muted); }
.tri__nome { font-size: 15px; font-weight: 600; fill: var(--color-ink); }
</style>
