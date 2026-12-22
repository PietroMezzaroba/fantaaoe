<script setup>
// ELO medio di ogni squadra nelle tre fasce del torneo, capitano compreso: i 3 con l'ELO più alto giocano in A, i 3 dopo in B, gli altri in C
// (le stesse righe rosse, gialle e azzurre delle rose in FinestreSquadre.vue). Non è la fascia di iscrizione.
// Il colore va dal rosso (media più bassa della colonna) al verde (la più alta).
import { ref, computed, onMounted } from 'vue'
import { api } from '../api.js'
import StatoDati from './StatoDati.vue'

const COLONNE = [
  { chiave: 'a', titolo: 'A', spiega: 'i 3 più forti' },
  { chiave: 'b', titolo: 'B', spiega: 'dal 4° al 6°' },
  { chiave: 'c', titolo: 'C', spiega: 'dal 7° in poi' },
  { chiave: 'tutti', titolo: 'Tutti', spiega: 'tutta la squadra' },
]

const squadre = ref([])
const caricamento = ref(true)
const errore = ref('')
const ordine = ref('a')

const media = (elo) => (elo.length ? Math.round(elo.reduce((t, x) => t + x, 0) / elo.length) : null)

const righe = computed(() =>
  squadre.value
    .map((s) => {
      const elo = s.giocatori.map((g) => g.elo).sort((x, y) => y - x)
      return { id: s.id, nome: s.nome.replace(/^Team /, ''), a: media(elo.slice(0, 3)), b: media(elo.slice(3, 6)), c: media(elo.slice(6)), tutti: media(elo) }
    })
    .sort((x, y) => (y[ordine.value] ?? 0) - (x[ordine.value] ?? 0)),
)

const estremi = computed(() =>
  Object.fromEntries(COLONNE.map(({ chiave }) => {
    const v = righe.value.map((r) => r[chiave]).filter((x) => x != null)
    return [chiave, { min: Math.min(...v), max: Math.max(...v) }]
  })),
)
// 25 = rosso, 155 = verde
function tinta(chiave, valore) {
  const { min, max } = estremi.value[chiave]
  if (valore == null || max === min) return null
  return { '--tinta': Math.round(25 + (130 * (valore - min)) / (max - min)) }
}

async function carica() {
  caricamento.value = true
  errore.value = ''
  try {
    squadre.value = await api('asta/squadre')
  } catch (e) {
    errore.value = e.message
  } finally {
    caricamento.value = false
  }
}
onMounted(carica)
</script>

<template>
  <section class="medie" aria-labelledby="medie-titolo">
    <h2 id="medie-titolo">ELO medio per fascia</h2>
    <p class="medie__nota">In ogni squadra i 3 con l'ELO più alto giocano in A, i 3 dopo in B, gli altri in C. Tocca una colonna per ordinare.</p>
    <StatoDati :caricamento="caricamento" :errore="errore" :vuoto="!righe.length" :righe="9" testo-vuoto="Non c'è ancora nessuna squadra." @riprova="carica">
      <div class="tabella">
        <table>
          <caption class="visually-hidden">ELO medio di ogni squadra nelle fasce A, B e C</caption>
          <thead>
            <tr>
              <th scope="col">Squadra</th>
              <th v-for="c in COLONNE" :key="c.chiave" scope="col" class="num" :aria-sort="ordine === c.chiave ? 'descending' : 'none'">
                <button type="button" :aria-pressed="ordine === c.chiave" :title="`${c.spiega}: ordina`" @click="ordine = c.chiave">
                  <span v-if="ordine === c.chiave" aria-hidden="true">↓</span>{{ c.titolo }}
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in righe" :key="r.id">
              <th scope="row" class="medie__squadra">{{ r.nome }}</th>
              <td v-for="c in COLONNE" :key="c.chiave" class="num medie__valore" :style="tinta(c.chiave, r[c.chiave])">{{ r[c.chiave] ?? '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </StatoDati>
  </section>
</template>

<style scoped>
.medie { max-width: 44rem; margin-bottom: var(--space-2xl); }
.medie h2 { margin: 0 0 var(--space-xs); font-size: var(--text-xl); }
.medie__nota { margin: 0 0 var(--space-md); color: var(--color-ink-2); font-size: var(--text-sm); max-width: 60ch; }
.medie table { border-collapse: separate; border-spacing: 2px; }
.medie th, .medie td { padding: var(--space-xs) var(--space-sm); border-bottom: 0; vertical-align: middle; }
.medie th:first-child { padding-left: 0; }
.medie__squadra { color: var(--color-ink); font-size: var(--text-md); white-space: normal; overflow-wrap: anywhere; }
.medie__valore { width: 5.5rem; border-radius: 3px; color: var(--color-ink); }
.medie__valore[style] { background: color-mix(in oklch, oklch(66% 0.15 var(--tinta)) 34%, transparent); }
@media (max-width: 560px) {
  .medie th, .medie td { padding-inline: var(--space-xs); }
  .medie__valore { width: 3.6rem; }
}
</style>
