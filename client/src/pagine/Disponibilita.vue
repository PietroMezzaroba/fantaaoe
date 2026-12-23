<script setup>
// /disponibilita: le sere libere di tutte le squadre, per fissare le partite. Solo admin e streamer.
//  - due squadre a confronto: le sere in cui può giocare qualcuno di tutte e due, dalla migliore;
//  - il riassunto squadre × giorni, con quanti hanno detto sì;
//  - ogni squadra aperta: la griglia dei giocatori e chi non ha ancora segnato niente.
// Dati: /api/disponibilita/squadre (senza note dei giocatori e senza ID Discord).
import { ref, computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api.js'
import { sessione, linkAccesso, accedi, puoEntrare } from '../sessione.js'
import { prossimiGiorni } from '../giorni.js'
import StatoDati from '../componenti/StatoDati.vue'
import GrigliaDisponibilita from '../componenti/GrigliaDisponibilita.vue'

const route = useRoute()
const squadre = ref([])
const giorni = ref(prossimiGiorni())
const caricamento = ref(true)
const errore = ref('')
const puo = computed(() => puoEntrare('streamer'))

async function carica() {
  caricamento.value = true
  errore.value = ''
  try {
    squadre.value = await api('disponibilita/squadre')
    giorni.value = prossimiGiorni()
  } catch (e) {
    errore.value = e.message
  } finally {
    caricamento.value = false
  }
}
// la sessione arriva dopo il primo disegno: si carica appena si sa chi è connesso
watch(() => sessione.caricata && puo.value, (si) => { if (si) carica() }, { immediate: true })

// ---------- conti di ogni squadra ----------
const conStato = (s, iso, stato) => s.giocatori.filter((g) => g.sere[iso] === stato)
const haSegnato = (g) => giorni.value.some((d) => g.sere[d.iso])
// prima chi ha più sì, poi più forse; a parità la prima sera
const righe = computed(() => squadre.value.map((s) => {
  const conti = giorni.value.map((d) => ({ ...d, si: conStato(s, d.iso, 'disponibile').length, forse: conStato(s, d.iso, 'forse').length }))
  const migliore = conti.filter((c) => c.si).sort((a, b) => b.si - a.si || b.forse - a.forse || a.iso.localeCompare(b.iso))[0] ?? null
  return { ...s, conti, migliore, mancano: s.giocatori.filter((g) => !haSegnato(g)) }
}))
const totale = computed(() => squadre.value.reduce((t, s) => t + s.giocatori.length, 0))
const segnati = computed(() => totale.value - righe.value.reduce((t, s) => t + s.mancano.length, 0))

// il colore dice quanta squadra c'è: da arancio (pochi) a verde (tutti)
const tinta = (c, s) => (c.si ? { '--tinta': 45 + Math.round(105 * Math.min(1, c.si / s.giocatori.length)) } : null)

// ---------- due squadre a confronto ----------
const idA = ref('')
const idB = ref('')
const scelte = computed(() => [idA.value, idB.value].map((id) => squadre.value.find((s) => s.id === id)))
const comuni = computed(() => {
  const [a, b] = scelte.value
  if (!a || !b) return null
  return giorni.value
    .map((d) => {
      const lati = [a, b].map((s) => ({ squadra: s, si: conStato(s, d.iso, 'disponibile'), forse: conStato(s, d.iso, 'forse') }))
      return { ...d, lati, minimo: Math.min(...lati.map((l) => l.si.length)), si: lati[0].si.length + lati[1].si.length, forse: lati[0].forse.length + lati[1].forse.length }
    })
    .filter((d) => d.minimo > 0)
    // conta prima la squadra messa peggio: 3 e 3 è meglio di 6 e 1
    .sort((x, y) => y.minimo - x.minimo || y.si - x.si || y.forse - x.forse || x.iso.localeCompare(y.iso))
})
// si vedono le prime cinque; le altre con un tasto, che si richiude quando si cambia squadra
const tutteLeSere = ref(false)
watch([idA, idB], () => { tutteLeSere.value = false })
const nomi = (elenco) => elenco.map((g) => g.nome).join(', ')
</script>

<template>
  <div class="dis">
    <header class="testa-pagina">
      <h1>Disponibilità delle squadre</h1>
      <p v-if="puo && !caricamento && !errore && squadre.length">{{ segnati }} giocatori su {{ totale }} hanno segnato almeno una sera nei prossimi 14 giorni.</p>
    </header>

    <div v-if="sessione.caricata && !puo" class="avviso">
      <span>Questa pagina è per admin e streamer. Le tue sere le segni dalla tua pagina.</span>
      <RouterLink v-if="sessione.autenticato" to="/io" class="btn">Vai alla tua pagina</RouterLink>
      <a v-else-if="sessione.loginAttivo || sessione.loginSviluppo" class="btn" :href="linkAccesso(route.fullPath)" @click="accedi">Accedi con Discord</a>
    </div>

    <StatoDati v-else :caricamento="caricamento" :errore="errore" :vuoto="!squadre.length" :righe="9" testo-vuoto="Non ci sono ancora squadre." @riprova="carica">
      <section class="dis-parte" aria-labelledby="dis-confronto">
        <h2 id="dis-confronto">Trova una sera per due squadre</h2>
        <div class="dis-scelta">
          <label class="campo"><span>Prima squadra</span>
            <select v-model="idA" class="cerca">
              <option value="">Scegli…</option>
              <option v-for="s in squadre" :key="s.id" :value="s.id" :disabled="s.id === idB">{{ s.nome }}</option>
            </select>
          </label>
          <label class="campo"><span>Seconda squadra</span>
            <select v-model="idB" class="cerca">
              <option value="">Scegli…</option>
              <option v-for="s in squadre" :key="s.id" :value="s.id" :disabled="s.id === idA">{{ s.nome }}</option>
            </select>
          </label>
        </div>
        <div aria-live="polite">
          <p v-if="!comuni" class="muto">Scegli due squadre: escono le sere in cui c'è qualcuno di tutte e due, dalla migliore.</p>
          <p v-else-if="!comuni.length" class="avviso-riga dis-niente">Per ora nessuna sera in comune: manca il sì di almeno un giocatore per squadra.</p>
          <ol v-else class="dis-comuni">
            <li v-for="(d, i) in tutteLeSere ? comuni : comuni.slice(0, 5)" :key="d.iso" :class="{ 'dis-comuni--prima': i === 0 }">
              <strong class="dis-comuni__giorno">{{ d.lungo }}</strong>
              <div v-for="l in d.lati" :key="l.squadra.id" class="dis-comuni__lato">
                <span><b class="num">{{ l.si.length }}</b> di {{ l.squadra.nome }}</span>
                <small class="muto">{{ nomi(l.si) }}<template v-if="l.forse.length">. Forse: {{ nomi(l.forse) }}</template></small>
              </div>
            </li>
          </ol>
          <button v-if="comuni?.length > 5 && !tutteLeSere" type="button" class="btn btn--linea dis-altre" @click="tutteLeSere = true">Mostra tutte le {{ comuni.length }} sere</button>
        </div>
      </section>

      <section class="dis-parte" aria-labelledby="dis-tutte">
        <div class="dis-testa">
          <h2 id="dis-tutte">Tutte le squadre</h2>
          <button type="button" class="btn btn--linea" @click="carica">Aggiorna</button>
        </div>
        <p class="muto piccolo">Il numero dice quanti hanno detto sì quella sera, il + quanti hanno detto forse.</p>
        <div class="io-disp-scorri" tabindex="0" role="region" aria-label="Riassunto delle squadre">
          <table class="dis-tab">
            <thead>
              <tr>
                <th scope="col">Squadra</th>
                <th scope="col">Con le date</th>
                <th v-for="d in giorni" :key="d.iso" scope="col" :class="{ 'io-disp--we': d.weekend }" :title="d.lungo">{{ d.breve }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in righe" :key="s.id">
                <th scope="row">{{ s.nome }}</th>
                <td class="num">{{ s.giocatori.length - s.mancano.length }} su {{ s.giocatori.length }}</td>
                <td
                  v-for="c in s.conti" :key="c.iso" class="num dis-tab__sera"
                  :class="{ 'io-disp--we': c.weekend, 'dis-tab__sera--piena': c.si, 'dis-tab__sera--top': s.migliore?.iso === c.iso }"
                  :style="tinta(c, s)" :title="`${s.nome}, ${c.lungo}: ${c.si} sì, ${c.forse} forse`"
                >{{ c.si || '' }}<small v-if="c.forse">+{{ c.forse }}</small></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="dis-parte" aria-labelledby="dis-dettaglio">
        <h2 id="dis-dettaglio">Giocatore per giocatore</h2>
        <details v-for="s in righe" :key="s.id" class="dis-squadra">
          <summary>
            <span class="dis-squadra__nome">{{ s.nome }}</span>
            <span class="muto piccolo">{{ s.migliore ? `meglio ${s.migliore.lungo}, ${s.migliore.si} sì` : 'nessuna sera segnata' }}</span>
          </summary>
          <GrigliaDisponibilita :giocatori="s.giocatori" :giorni="giorni" :migliore="s.migliore?.iso" :titolo="`Disponibilità di ${s.nome}`" />
          <p v-if="s.mancano.length" class="piccolo"><strong>Non hanno ancora segnato niente:</strong> {{ nomi(s.mancano) }}.</p>
          <p v-else class="muto piccolo">Hanno segnato tutti.</p>
        </details>
      </section>
    </StatoDati>
  </div>
</template>

<style scoped>
.dis-parte { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-sm); margin-bottom: var(--space-2xl); }
.dis-parte h2, .dis-parte p { margin: 0; }
.dis-testa { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--space-sm); }
.dis-scelta { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); gap: var(--space-md); max-width: 40rem; }
.dis-scelta .cerca { width: 100%; }

.dis-comuni { list-style: none; margin: 0; padding: 0; }
.dis-comuni li { display: grid; grid-template-columns: 13rem repeat(2, minmax(0, 1fr)); gap: var(--space-2xs) var(--space-lg); padding: var(--space-sm) var(--space-md); border-bottom: var(--rule-hair) solid var(--color-rule); }
.dis-altre { margin-top: var(--space-sm); }
.dis-comuni--prima { background: var(--color-paper-2); box-shadow: inset 3px 0 0 var(--color-accent); border-radius: var(--radius-card); }
.dis-comuni__giorno::first-letter { text-transform: uppercase; }
.dis-comuni__lato { display: grid; align-content: start; min-width: 0; overflow-wrap: anywhere; }

.dis-tab { border-collapse: separate; border-spacing: 2px; font-size: var(--text-sm); }
.dis-tab th, .dis-tab td { padding: var(--space-2xs) var(--space-xs); text-align: center; white-space: nowrap; }
.dis-tab thead th { font-weight: 400; color: var(--color-muted); font-size: var(--text-xs); }
.dis-tab th:first-child { text-align: left; font-weight: 600; position: sticky; left: 0; background: var(--color-paper); }
.dis-tab__sera { min-width: 2.75rem; border-radius: 4px; }
.dis-tab__sera small { color: var(--color-ink-2); margin-left: 1px; }
.dis-tab__sera--piena { background: oklch(0.62 0.14 var(--tinta) / 0.42); color: var(--color-ink); }
.dis-tab__sera--top { font-weight: 700; box-shadow: inset 0 0 0 2px oklch(0.68 0.15 var(--tinta)); }

.dis-squadra { border-bottom: var(--rule-hair) solid var(--color-rule); padding: var(--space-sm) 0; }
.dis-squadra summary { cursor: pointer; }
.dis-squadra summary:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }
.dis-squadra__nome { font-weight: 600; margin-right: var(--space-sm); }
.dis-squadra[open] summary { margin-bottom: var(--space-sm); }
.dis-squadra > p { margin-top: var(--space-sm); }

@media (max-width: 700px) {
  .dis-comuni li { grid-template-columns: minmax(0, 1fr); padding: var(--space-sm); }
}
</style>
