<script setup>
// /gironi: i tre gironi del torneo, con gli incontri, capitano, ELO medio e rosa di ogni squadra, e il tabellone della fase finale.
// Composizione e calcolo della classifica stanno in gironi.js, le squadre arrivano da /api/asta/squadre, i risultati da /api/sfide.
import { ref, computed, onMounted } from 'vue'
import { api } from '../api.js'
import { GIRONI, DATE_GIRONI, DATE_FINALI, PUNTI, classifica, giocata, nomeCorto } from '../gironi.js'
import StatoDati from '../componenti/StatoDati.vue'
import TriangoloGirone from '../componenti/TriangoloGirone.vue'
import TabelloneFinale from '../componenti/TabelloneFinale.vue'

const squadre = ref([])
const sfide = ref([])
const caricamento = ref(true)
const errore = ref('')

const media = (g) => (g.length ? Math.round(g.reduce((t, x) => t + x.elo, 0) / g.length) : null)

const gironi = computed(() => GIRONI.map((g) => ({
  ...g,
  squadre: g.squadre.map((posto, i) => {
    const s = squadre.value.find((x) => x.id === posto.id)
    const giocatori = [...(s?.giocatori ?? [])].sort((a, b) => b.elo - a.elo)
    return { id: posto.id, casella: `${g.lettera}${i + 1}`, nome: s?.nome ?? posto.nome, capitano: s?.capitano, giocatori, elo: media(giocatori), tua: giocatori.some((x) => x.tu) }
  }),
})).map((g) => ({
  ...g,
  classifica: classifica(g.squadre.map((s) => s.id), sfide.value).map((r) => ({ ...g.squadre.find((s) => s.id === r.id), ...r })),
})))

// tutte e nove insieme: i posti decidono gli abbinamenti della fase finale
const iniziato = computed(() => sfide.value.some(giocata))
const generale = computed(() => {
  const tutte = gironi.value.flatMap((g) => g.squadre)
  return classifica(tutte.map((s) => s.id), sfide.value).map((r) => ({ ...r, nome: tutte.find((s) => s.id === r.id).nome }))
})

// come nelle rose dell'asta: 1-3 fascia A, 4-6 fascia B, dal 7 fascia C
const fascia = (i) => (i < 3 ? 'A' : i < 6 ? 'B' : 'C')

// l'ELO medio va dal rosso (la squadra più bassa del torneo) al verde (la più alta)
const estremi = computed(() => {
  const v = gironi.value.flatMap((g) => g.squadre.map((s) => s.elo)).filter((x) => x != null)
  return { min: Math.min(...v), max: Math.max(...v) }
})
function tinta(elo) {
  const { min, max } = estremi.value
  return max > min ? { '--tinta': Math.round(25 + (130 * (elo - min)) / (max - min)) } : null
}

async function carica() {
  caricamento.value = true
  errore.value = ''
  try {
    ;[squadre.value, sfide.value] = await Promise.all([api('asta/squadre'), api('sfide')])
  } catch (e) {
    errore.value = e.message
  } finally {
    caricamento.value = false
  }
}
onMounted(carica)
</script>

<template>
  <div class="testa-pagina">
    <h1>Gironi</h1>
    <p>Nove squadre in tre gironi, tutti contro tutti: ogni lato del triangolo è un incontro. Si gioca {{ DATE_GIRONI }}.</p>
  </div>

  <StatoDati :caricamento="caricamento" :errore="errore" :righe="9" @riprova="carica">
    <div class="gironi">
      <section v-for="g in gironi" :key="g.lettera" class="girone" :aria-labelledby="`girone-${g.lettera}`">
        <h2 :id="`girone-${g.lettera}`">Girone {{ g.lettera }}</h2>
        <TriangoloGirone :lettera="g.lettera" :squadre="g.squadre" :sfide="sfide" />
        <details v-for="s in g.classifica" :key="s.id" class="sq">
          <summary>
            <span class="sq__posto num">{{ s.casella }}</span>
            <span class="sq__chi">
              <strong>{{ nomeCorto(s.nome) }}</strong>
              <small v-if="s.giocate" class="muto">{{ s.giocate }} {{ s.giocate === 1 ? 'sfida' : 'sfide' }}, partite {{ s.vinte }}–{{ s.perse }}</small>
              <small v-else-if="s.capitano" class="muto">{{ s.capitano }}</small>
              <small v-if="s.tua" class="sq__tua">La tua squadra</small>
            </span>
            <span class="sq__punti num"><b>{{ s.punti }}</b> pt</span>
            <span v-if="s.elo" class="sq__elo num" :style="tinta(s.elo)" title="ELO medio della squadra"><span class="visually-hidden">ELO medio </span>{{ s.elo }}</span>
          </summary>
          <ol v-if="s.giocatori.length" class="sq__rosa">
            <li v-for="(p, i) in s.giocatori" :key="p.idAcquisto" :class="{ 'sq__rosa--stacco': i === 3 || i === 6 }">
              <span class="sq__fascia">{{ fascia(i) }}</span>
              <span class="sq__nome">{{ p.nome }}<small v-if="p.capitano" class="muto"> capitano</small><small v-if="p.tu" class="sq__tua"> tu</small></span>
              <span class="num">{{ p.elo }}</span>
            </li>
          </ol>
          <p v-else class="muto piccolo">La rosa non c'è ancora.</p>
        </details>
      </section>
    </div>
    <p class="muto piccolo gironi__nota">Le squadre sono in ordine di classifica. Tocca una squadra per vedere la rosa. Il numero colorato è l'ELO medio: rosso la più bassa del torneo, verde la più alta.</p>

    <section class="gironi__punti" aria-labelledby="gironi-punti">
      <h2 id="gironi-punti">Punti per sfida</h2>
      <p>In ogni incontro ci sono tre sfide, una per fascia. Ogni sfida sono tre partite e si giocano tutte. I punti delle tre fasce si sommano. A parità contano gli scontri diretti, poi i 3–0.</p>
      <dl>
        <div v-for="[ris, p] in PUNTI" :key="ris"><dt class="num">{{ ris }}</dt><dd class="num">{{ p }} {{ p === 1 ? 'punto' : 'punti' }}</dd></div>
      </dl>
    </section>

    <section v-if="iniziato" class="gironi__generale" aria-labelledby="gironi-generale">
      <h2 id="gironi-generale">Classifica generale</h2>
      <div class="tabella">
        <table>
          <thead><tr><th scope="col" class="num">Posto</th><th scope="col">Squadra</th><th scope="col" class="num">Sfide</th><th scope="col" class="num">Partite</th><th scope="col" class="num">Punti</th></tr></thead>
          <tbody>
            <tr v-for="r in generale" :key="r.id"><td class="num">{{ r.posto }}</td><th scope="row">{{ nomeCorto(r.nome) }}</th><td class="num">{{ r.giocate }}</td><td class="num">{{ r.vinte }}–{{ r.perse }}</td><td class="num"><b>{{ r.punti }}</b></td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="gironi__finale" aria-labelledby="gironi-finale">
      <h2 id="gironi-finale">Fase finale</h2>
      <p>{{ DATE_FINALI.replace('dal', 'Dal') }}, a eliminazione diretta: chi vince va avanti. Ogni incontro sono nove partite, tre per fascia.</p>
      <p class="avviso-riga">Il tabellone è quello del 2025, da confermare per quest'anno. I numeri sono i posti in classifica dopo i gironi.</p>
      <TabelloneFinale />
    </section>
    <RouterLink to="/partite" class="btn btn--linea">Vai alle partite</RouterLink>
  </StatoDati>
</template>

<style scoped>
.gironi { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-lg); align-items: start; }
.girone { background: var(--color-paper-2); border-radius: var(--radius-card); padding: var(--space-md); }
.girone h2 { margin: 0 0 var(--space-xs); font-size: var(--text-xl); }
.sq { border-top: var(--rule-hair) solid var(--color-rule-2); }
.sq summary { display: grid; grid-template-columns: 2rem minmax(0, 1fr) auto auto; gap: var(--space-sm); align-items: center; padding: var(--space-sm) 0; cursor: pointer; list-style: none; }
.sq summary::-webkit-details-marker { display: none; }
.sq summary:hover strong { text-decoration: underline; }
.sq summary:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }
.sq__posto { color: var(--color-muted); }
.sq__chi { display: grid; min-width: 0; overflow-wrap: anywhere; }
.sq__chi strong { font-size: var(--text-lg); font-weight: 600; }
.sq__tua { color: var(--color-accent); }
.sq__punti { white-space: nowrap; color: var(--color-ink-2); }
.sq__punti b { font-size: var(--text-lg); color: var(--color-ink); }
.sq__elo { padding: var(--space-2xs) var(--space-xs); border-radius: 3px; }
.sq__elo[style] { background: color-mix(in oklch, oklch(66% 0.15 var(--tinta)) 34%, transparent); }
.sq__rosa { list-style: none; margin: 0; padding: 0 0 var(--space-md); font-size: var(--text-sm); }
.sq__rosa li { display: grid; grid-template-columns: 2rem minmax(0, 1fr) auto; gap: var(--space-sm); padding: var(--space-2xs) 0; }
.sq__rosa--stacco { border-top: var(--rule-hair) dashed var(--color-rule-2); }
.sq__fascia { color: var(--color-muted); }
.sq__nome { min-width: 0; overflow-wrap: anywhere; }
.gironi__nota { margin: var(--space-sm) 0 var(--space-xl); }
.gironi__punti { max-width: 40rem; margin-bottom: var(--space-2xl); }
.gironi__generale { max-width: 44rem; margin-bottom: var(--space-2xl); }
.gironi__generale h2 { margin: 0 0 var(--space-xs); font-size: var(--text-xl); }
.gironi__generale tbody th { color: var(--color-ink); font-size: var(--text-md); }
.gironi__finale { margin-bottom: var(--space-xl); }
.gironi__finale h2 { margin: 0 0 var(--space-xs); font-size: var(--text-xl); }
.gironi__finale > p:not(.avviso-riga) { margin: 0 0 var(--space-md); color: var(--color-ink-2); max-width: 60ch; }
.gironi__punti h2 { margin: 0 0 var(--space-xs); }
.gironi__punti p { margin: 0 0 var(--space-md); color: var(--color-ink-2); }
.gironi__punti dl { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-sm); margin: 0; }
.gironi__punti dt { font-size: var(--text-lg); font-weight: 600; }
.gironi__punti dd { margin: 0; color: var(--color-ink-2); }
@media (max-width: 60rem) { .gironi { grid-template-columns: minmax(0, 1fr); } }
</style>
