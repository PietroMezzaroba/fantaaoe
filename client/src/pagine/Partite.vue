<script setup>
// /partite: le sfide dei gironi. In calendario (dalla più vicina), risultati (dal più recente), ancora da fissare (per incontro).
// Admin e streamer toccano una sfida per metterci data e risultato. Lo storico dei TG Dito sta in /storico (Storico.vue).
import { ref, computed, onMounted } from 'vue'
import { api, ora } from '../api.js'
import { puoEntrare } from '../sessione.js'
import { GIRONI, DATE_GIRONI, giocata, nomeCorto } from '../gironi.js'
import StatoDati from '../componenti/StatoDati.vue'
import ModificaSfida from '../componenti/ModificaSfida.vue'

const sfide = ref([])
const nomi = ref(new Map())
const caricamento = ref(true)
const errore = ref('')
const squadra = ref('')
const aperta = ref(null)
const puo = computed(() => puoEntrare('streamer'))

async function carica() {
  caricamento.value = true
  errore.value = ''
  try {
    const [elenco, squadre] = await Promise.all([api('sfide'), api('asta/squadre')])
    nomi.value = new Map(squadre.map((s) => [s.id, s.nome]))
    sfide.value = elenco
  } catch (e) {
    errore.value = e.message
  } finally {
    caricamento.value = false
  }
}
onMounted(carica)

const nome = (id) => nomi.value.get(id) ?? GIRONI.flatMap((g) => g.squadre).find((s) => s.id === id)?.nome ?? 'Squadra'
const scelte = computed(() => GIRONI.flatMap((g) => g.squadre.map((s) => ({ id: s.id, nome: nomeCorto(nome(s.id)) }))).sort((a, b) => a.nome.localeCompare(b.nome)))
const viste = computed(() => sfide.value.filter((s) => !squadra.value || s.idSquadra1 === squadra.value || s.idSquadra2 === squadra.value))

const giornoLungo = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
function perGiorno(elenco) {
  const m = new Map()
  for (const s of elenco) {
    const g = s.quando ? giornoLungo.format(new Date(s.quando)) : 'Senza data'
    m.set(g, [...(m.get(g) ?? []), s])
  }
  return [...m]
}
const prossime = computed(() => perGiorno(viste.value.filter((s) => !giocata(s) && s.quando).sort((a, b) => a.quando.localeCompare(b.quando))))
const risultati = computed(() => perGiorno(viste.value.filter(giocata).sort((a, b) => (b.quando ?? '').localeCompare(a.quando ?? ''))))
const daFissare = computed(() => {
  const m = new Map()
  for (const s of viste.value.filter((x) => !giocata(x) && !x.quando)) {
    const k = `${s.idSquadra1}-${s.idSquadra2}`
    m.set(k, [...(m.get(k) ?? []), s])
  }
  return [...m.values()]
})
const gruppi = computed(() => [
  { chiave: 'calendario', titolo: 'In calendario', giorni: prossime.value },
  { chiave: 'risultati', titolo: 'Risultati', giorni: risultati.value },
].filter((g) => g.giorni.length))
const fatte = computed(() => sfide.value.filter(giocata).length)
const passata = (s) => !giocata(s) && new Date(s.quando) < new Date()

function salvata(nuova) {
  sfide.value = sfide.value.map((s) => (s.id === nuova.id ? nuova : s))
  aperta.value = null
}
</script>

<template>
  <div class="testa-pagina">
    <h1>Partite</h1>
    <p>I gironi si giocano {{ DATE_GIRONI }}. Ogni incontro sono tre sfide, una per fascia.<template v-if="sfide.length"> Giocate {{ fatte }} su {{ sfide.length }}.</template></p>
    <p v-if="puo" class="piccolo">Tocca una sfida per metterci data e risultato. Per scegliere la sera guarda le <RouterLink to="/disponibilita">disponibilità</RouterLink>.</p>
  </div>

  <StatoDati :caricamento="caricamento" :errore="errore" :vuoto="!sfide.length" :righe="9" testo-vuoto="Non c'è ancora nessuna partita." @riprova="carica">
    <label class="campo pt-filtro"><span>Squadra</span>
      <select v-model="squadra" class="cerca">
        <option value="">Tutte</option>
        <option v-for="s in scelte" :key="s.id" :value="s.id">{{ s.nome }}</option>
      </select>
    </label>

    <section v-for="gr in gruppi" :key="gr.chiave" class="pt-parte" :aria-labelledby="`pt-${gr.chiave}`">
      <h2 :id="`pt-${gr.chiave}`">{{ gr.titolo }}</h2>
      <div v-for="[g, elenco] in gr.giorni" :key="g" class="pt-giorno">
        <h3>{{ g }}</h3>
        <ul>
          <li v-for="s in elenco" :key="s.id">
            <component :is="puo ? 'button' : 'div'" :type="puo ? 'button' : null" class="pt-sfida" @click="puo && (aperta = s)">
              <span class="pt-sfida__ora num">{{ ora(s.quando) }}</span>
              <span class="pt-sfida__chi">
                <span :class="{ 'pt-vince': s.vinte1 > s.vinte2 }">{{ nomeCorto(nome(s.idSquadra1)) }}</span>
                <b v-if="giocata(s)" class="num">{{ s.vinte1 }}–{{ s.vinte2 }}</b><span v-else class="muto">contro</span>
                <span :class="{ 'pt-vince': s.vinte2 > s.vinte1 }">{{ nomeCorto(nome(s.idSquadra2)) }}</span>
              </span>
              <span class="muto piccolo">Fascia {{ s.fascia }}<template v-if="passata(s)">, manca il risultato</template></span>
            </component>
          </li>
        </ul>
      </div>
    </section>

    <section v-if="daFissare.length" class="pt-parte" aria-labelledby="pt-fissare">
      <h2 id="pt-fissare">Ancora da fissare</h2>
      <ul>
        <li v-for="inc in daFissare" :key="inc[0].id" class="pt-incontro">
          <span>{{ nomeCorto(nome(inc[0].idSquadra1)) }} <span class="muto">contro</span> {{ nomeCorto(nome(inc[0].idSquadra2)) }}</span>
          <span class="pt-fasce">
            <span class="muto piccolo">{{ inc.length === 1 ? 'Fascia' : 'Fasce' }}</span>
            <template v-for="s in inc" :key="s.id">
              <button v-if="puo" type="button" class="btn btn--linea pt-fascia" :aria-label="`${nomeCorto(nome(s.idSquadra1))} contro ${nomeCorto(nome(s.idSquadra2))}, fascia ${s.fascia}: metti data o risultato`" @click="aperta = s">{{ s.fascia }}</button>
              <b v-else>{{ s.fascia }}</b>
            </template>
          </span>
        </li>
      </ul>
    </section>
    <div class="pt-link">
      <RouterLink to="/gironi" class="btn btn--linea">Gironi e classifica</RouterLink>
      <RouterLink to="/storico" class="piccolo">Cerchi i TG Dito? Lo storico è qui</RouterLink>
    </div>
  </StatoDati>

  <ModificaSfida v-if="aperta" :sfida="aperta" :nome1="nome(aperta.idSquadra1)" :nome2="nome(aperta.idSquadra2)" @chiudi="aperta = null" @salvata="salvata" />
</template>

<style scoped>
.pt-filtro { max-width: 18rem; margin-bottom: var(--space-xl); }
.pt-parte { max-width: 48rem; margin-bottom: var(--space-2xl); }
.pt-parte h2 { margin: 0 0 var(--space-sm); font-size: var(--text-xl); }
.pt-parte ul { list-style: none; margin: 0; padding: 0; }
.pt-giorno { margin-bottom: var(--space-md); }
.pt-giorno h3 { margin: 0; font-size: var(--text-sm); font-weight: 400; color: var(--color-ink-2); }
.pt-giorno h3::first-letter { text-transform: uppercase; }
.pt-sfida {
  display: grid; grid-template-columns: 3.5rem minmax(0, 1fr) auto; gap: var(--space-sm); align-items: baseline; width: 100%;
  padding: var(--space-sm) 0; border: 0; border-bottom: var(--rule-hair) solid var(--color-rule); background: none; color: inherit; font: inherit; text-align: left;
}
button.pt-sfida { cursor: pointer; }
button.pt-sfida:hover { background: var(--color-paper-2); }
button.pt-sfida:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }
.pt-sfida__chi { display: flex; flex-wrap: wrap; gap: 0 var(--space-xs); }
.pt-vince { color: var(--color-accent); font-weight: 600; }
.pt-incontro { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--space-xs) var(--space-md); padding: var(--space-sm) 0; border-bottom: var(--rule-hair) solid var(--color-rule); }
.pt-fasce { display: flex; align-items: center; gap: var(--space-xs); }
.pt-fascia { min-width: 40px; padding: 0; }
.pt-link { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-md); }
@media (max-width: 40rem) {
  .pt-sfida { grid-template-columns: 3rem minmax(0, 1fr); row-gap: 0; }
  .pt-incontro { flex-direction: column; align-items: flex-start; }
  .pt-sfida > :last-child { grid-column: 2; }
}
</style>
