<script setup>
// /capitani: chi fa il capitano e in che giorno si fa l'asta.
//  - admin: griglia candidati × giorni, il giorno che conviene, «Incorona» (ruolo capitano + portafoglio);
//  - candidato: le sue sere tra i giorni proposti e la data, quando è fissata;
//  - gli altri: la pagina dice che è riservata (le disponibilità non sono pubbliche).
// Dati: /api/capitani. Le sere sono le stesse di «La tua pagina».
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api, apiPost, apiPut, apiDelete, elo } from '../api.js'
import { sessione, linkAccesso, accedi } from '../sessione.js'
import StatoDati from '../componenti/StatoDati.vue'

const route = useRoute()
const dati = ref(null)
const caricamento = ref(true)
const errore = ref('')
const avviso = ref(null) // { testo, male }
const occupato = ref('') // la cosa che si sta salvando: 'id', 'id|giorno', 'date', 'data'

async function carica() {
  if (!sessione.autenticato) { caricamento.value = false; return }
  if (!dati.value) caricamento.value = true
  errore.value = ''
  try {
    dati.value = await api('capitani')
  } catch (e) {
    errore.value = e.message
  } finally {
    caricamento.value = false
  }
}
// la sessione arriva dopo il primo disegno: si carica appena si sa chi è connesso
watch(() => [sessione.caricata, sessione.discordId], () => { if (sessione.caricata) carica() }, { immediate: true })

function avvisa(testo, male = false) {
  const a = { testo, male }
  avviso.value = a
  setTimeout(() => { if (avviso.value === a) avviso.value = null }, male ? 8000 : 4000)
}

// ogni modifica: si manda, si rilegge tutto, e se va male lo si dice
async function salva(chiave, azione, testo) {
  if (occupato.value) return
  occupato.value = chiave
  try {
    await azione()
    if (testo) avvisa(testo)
  } catch (e) {
    avvisa(e.message, true)
  }
  try { dati.value = await api('capitani') } catch { /* resta quello che c'era */ }
  occupato.value = ''
}

// ---------- giorni ----------
const fmtColonna = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric' })
const fmtLungo = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
const comeData = (iso) => new Date(`${iso}T12:00:00`)
const breve = (iso) => fmtColonna.format(comeData(iso))
const lungo = (iso) => fmtLungo.format(comeData(iso))

const candidati = computed(() => dati.value?.candidati ?? [])
const inGioco = computed(() => candidati.value.filter((c) => c.capitano || c.risposta === 'si' || c.risposta === 'da_sentire'))
const riserve = computed(() => candidati.value.filter((c) => !c.capitano && c.risposta === 'riserva'))
const rinunce = computed(() => candidati.value.filter((c) => !c.capitano && c.risposta === 'no'))
const incoronati = computed(() => candidati.value.filter((c) => c.capitano).length)

// il conto di ogni giorno è su chi è in gioco; le riserve si contano a parte
const conti = computed(() => (dati.value?.date ?? []).map((iso) => {
  const quanti = (stato, elenco = inGioco.value) => elenco.filter((c) => c.sere[iso] === stato).length
  const si = quanti('disponibile'), forse = quanti('forse'), no = quanti('indisponibile')
  return { iso, si, forse, no, vuoti: inGioco.value.length - si - forse - no, riserve: quanti('disponibile', riserve.value) }
}))
// prima chi ha più sì, poi più forse; a pari merito restano tutti e due
const migliori = computed(() => {
  const validi = conti.value.filter((g) => g.si > 0)
  if (!validi.length) return []
  const cima = [...validi].sort((a, b) => b.si - a.si || b.forse - a.forse)[0]
  return validi.filter((g) => g.si === cima.si && g.forse === cima.forse)
})
const migliore = computed(() => (migliori.value.length === 1 ? migliori.value[0] : null))
const mancano = computed(() => (migliore.value ? inGioco.value.filter((c) => c.sere[migliore.value.iso] !== 'disponibile') : []))
const calore = (g) => ({ '--quota': inGioco.value.length ? `${Math.round((g.si / inGioco.value.length) * 100)}%` : '0%' })
const eMigliore = (iso) => migliori.value.some((g) => g.iso === iso)

// ---------- sere ----------
const SERE = { disponibile: 'Sì', forse: 'Forse', indisponibile: 'No' }
const GIRO = ['disponibile', 'forse', 'indisponibile', null]
const testoSera = (c, iso) => SERE[c.sere[iso]] ?? '?'
const giraSera = (c, iso) => segna(c, iso, GIRO[(GIRO.indexOf(c.sere[iso] ?? null) + 1) % GIRO.length])
function segna(c, iso, stato) {
  salva(`${c.idDiscord}|${iso}`, () => apiPut(`capitani/${c.idDiscord}/sera`, { data: iso, stato }))
}

// ---------- candidati ----------
const RISPOSTE = [['si', 'Ci sta'], ['da_sentire', 'Da sentire'], ['riserva', 'Riserva'], ['no', 'Non vuole']]
const cambiaRisposta = (c, risposta) => salva(c.idDiscord, () => apiPut(`capitani/${c.idDiscord}`, { risposta }))
const cambiaNote = (c, note) => { if (note.trim() !== c.note) salva(c.idDiscord, () => apiPut(`capitani/${c.idDiscord}`, { note }), 'Nota salvata.') }
const incorona = (c) => salva(c.idDiscord, () => apiPost(`capitani/${c.idDiscord}/incorona`), `${c.nome} è capitano.`)
function togliCorona(c) {
  if (window.confirm(`Togliere il ruolo di capitano a ${c.nome}? Perde anche il portafoglio e il posto nell'ordine di chiamata.`))
    salva(c.idDiscord, () => apiDelete(`capitani/${c.idDiscord}/incorona`), `${c.nome} non è più capitano.`)
}
const togli = (c) => salva(c.idDiscord, () => apiDelete(`capitani/${c.idDiscord}`), `${c.nome} tolto dall'elenco.`)

// aggiungere un candidato: si sceglie tra gli utenti del sito
const utenti = ref([])
const nuovo = ref('')
async function caricaUtenti() {
  if (!utenti.value.length) utenti.value = await api('admin/utenti').catch(() => [])
}
const aggiungibili = computed(() => {
  const gia = new Set(candidati.value.map((c) => c.idDiscord))
  return utenti.value.filter((u) => !gia.has(u.idDiscord))
})
function aggiungi() {
  const cercato = nuovo.value.trim().toLowerCase()
  const trovati = aggiungibili.value.filter((u) => u.nome.toLowerCase() === cercato)
  if (trovati.length !== 1) {
    avvisa(trovati.length ? 'Ci sono più utenti con questo nome: usa la scheda Utenti di Admin.' : 'Scegli un nome dall\'elenco.', true)
    return
  }
  nuovo.value = ''
  salva(trovati[0].idDiscord, () => apiPut(`capitani/${trovati[0].idDiscord}`, { risposta: 'da_sentire' }), `${trovati[0].nome} aggiunto ai candidati.`)
}

// ---------- date ----------
const nuovaData = ref('')
const salvaDate = (date) => salva('date', () => apiPut('capitani/date-proposte', { date }))
function aggiungiData() {
  if (!nuovaData.value) return
  const d = nuovaData.value
  nuovaData.value = ''
  salvaDate([...dati.value.date, d])
}
const togliData = (iso) => salvaDate(dati.value.date.filter((d) => d !== iso))
const fissa = (iso) => salva('data', () => apiPut('capitani/data-asta', { data: iso }), iso ? `Asta fissata: ${lungo(iso)}.` : 'La data è di nuovo da decidere.')

const io = computed(() => candidati.value.find((c) => c.idDiscord === dati.value?.io) ?? null)
const gruppi = computed(() => [
  { chiave: 'gioco', titolo: null, righe: inGioco.value },
  { chiave: 'riserve', titolo: 'Riserve', righe: riserve.value },
  { chiave: 'no', titolo: 'Non vogliono farlo', righe: rinunce.value },
].filter((g) => g.righe.length))

onMounted(() => { if (sessione.ruoli.includes('admin')) caricaUtenti() })
</script>

<template>
  <div class="cap">
    <header class="testa-pagina">
      <h1>Capitani e data dell'asta</h1>
      <p v-if="dati?.admin">Segna chi ci sta e quali sere può: il giorno con più capitani viene fuori da solo.</p>
    </header>

    <div v-if="sessione.caricata && !sessione.autenticato" class="avviso">
      <span>Questa pagina è per gli admin e per chi fa il capitano.</span>
      <a v-if="sessione.loginAttivo || sessione.loginSviluppo" class="btn" :href="linkAccesso(route.fullPath)" @click="accedi">Accedi con Discord</a>
    </div>

    <StatoDati v-else :caricamento="caricamento || !sessione.caricata" :errore="errore" :vuoto="false" :righe="8" @riprova="carica">
      <p class="cap-avviso" :class="{ 'cap-avviso--male': avviso?.male }" role="status" aria-live="polite">{{ avviso?.testo }}</p>

      <div v-if="dati && !dati.admin && !dati.candidato" class="avviso">
        <span>Non sei tra i candidati capitani. Se vuoi farlo, scrivi a un admin su Discord.</span>
        <RouterLink to="/io" class="btn btn--linea">Vai alla tua pagina</RouterLink>
      </div>

      <template v-else-if="dati">
        <!-- la data -->
        <section class="cap-data" :class="{ 'cap-data--fissata': dati.dataAsta }" aria-label="Data dell'asta">
          <div v-if="dati.dataAsta">
            <p class="cap-data__giorno">L'asta è {{ lungo(dati.dataAsta) }}</p>
          </div>
          <div v-else-if="!dati.admin">
            <p class="cap-data__giorno">La data non è ancora decisa</p>
            <p class="muto">Segna qui sotto le sere in cui puoi esserci.</p>
          </div>
          <div v-else-if="migliore">
            <p class="cap-data__giorno">Conviene {{ lungo(migliore.iso) }}</p>
            <p class="muto">
              {{ migliore.si }} {{ migliore.si === 1 ? 'capitano può' : 'capitani possono' }} su {{ inGioco.length }}<template v-if="mancano.length">. Non sicuri: {{ mancano.map((c) => c.nome).join(', ') }}</template>.
            </p>
          </div>
          <div v-else-if="migliori.length">
            <p class="cap-data__giorno">Pari merito: {{ migliori.map((g) => breve(g.iso)).join(', ') }}</p>
            <p class="muto">{{ migliori[0].si }} capitani su {{ inGioco.length }} in ognuno. Scegli il giorno dalla riga in fondo alla griglia.</p>
          </div>
          <p v-else class="cap-data__giorno">Nessuna sera segnata per ora</p>
          <template v-if="dati.admin">
            <button v-if="dati.dataAsta" type="button" class="btn btn--linea" :disabled="!!occupato" @click="fissa(null)">Cambia data</button>
            <button v-else-if="migliore" type="button" class="btn" :disabled="!!occupato" @click="fissa(migliore.iso)">Fissa per {{ breve(migliore.iso) }}</button>
          </template>
        </section>

        <!-- le proprie sere (anche l'admin, se è candidato, le segna dalla griglia) -->
        <section v-if="!dati.admin && io" aria-labelledby="cap-mie">
          <h2 id="cap-mie">Le tue sere</h2>
          <p v-if="!dati.date.length" class="muto">Gli admin non hanno ancora proposto dei giorni.</p>
          <ul v-else class="cap-mie">
            <li v-for="iso in dati.date" :key="iso">
              <span>{{ lungo(iso) }}</span>
              <div class="scelta" role="group" :aria-label="`Puoi esserci ${lungo(iso)}?`">
                <button v-for="(testo, stato) in SERE" :key="stato" type="button" :class="`cap-si--${stato}`" :aria-pressed="io.sere[iso] === stato" :disabled="!!occupato" @click="segna(io, iso, stato)">{{ testo }}</button>
              </div>
            </li>
          </ul>
        </section>

        <template v-if="dati.admin">
          <section aria-labelledby="cap-griglia">
            <div class="cap-testa">
              <h2 id="cap-griglia">{{ inGioco.length }} in gioco, {{ incoronati }} {{ incoronati === 1 ? 'incoronato' : 'incoronati' }}</h2>
              <p class="muto piccolo">Un clic su una sera la cambia: sì, forse, no, non si sa.</p>
            </div>
            <p v-if="!candidati.length" class="muto">Nessun candidato: aggiungi il primo qui sotto.</p>
            <div v-else class="tabella cap-scorri" tabindex="0" role="region" aria-label="Disponibilità dei capitani">
              <table class="cap-tabella">
                <thead>
                  <tr>
                    <th scope="col">Capitano</th>
                    <th v-for="g in conti" :key="g.iso" scope="col" class="cap-g" :class="{ 'cap-g--migliore': eMigliore(g.iso) }">{{ breve(g.iso) }}</th>
                    <th scope="col">Risposta</th>
                    <th scope="col">Nota</th>
                    <th scope="col"><span class="visually-hidden">Azioni</span></th>
                  </tr>
                </thead>
                <tbody v-for="gruppo in gruppi" :key="gruppo.chiave" :class="`cap-gruppo--${gruppo.chiave}`">
                  <tr v-if="gruppo.titolo" class="cap-gruppo"><th scope="rowgroup" :colspan="conti.length + 4">{{ gruppo.titolo }}</th></tr>
                  <tr v-for="c in gruppo.righe" :key="c.idDiscord">
                    <th scope="row" class="cap-nome">
                      <span class="cap-nome__testo">{{ c.nome }}</span>
                      <span class="muto piccolo">{{ c.iscritto ? `${elo(c.elo)} · fascia ${c.fascia === 'da_calcolare' ? 'da calcolare' : c.fascia}` : 'non iscritto' }}</span>
                    </th>
                    <td v-for="g in conti" :key="g.iso" class="cap-g">
                      <button
                        type="button"
                        class="cap-sera"
                        :class="`cap-sera--${c.sere[g.iso] ?? 'vuota'}`"
                        :disabled="!!occupato"
                        :aria-label="`${c.nome}, ${lungo(g.iso)}: ${SERE[c.sere[g.iso]] ?? 'non si sa'}`"
                        @click="giraSera(c, g.iso)"
                      >{{ testoSera(c, g.iso) }}</button>
                    </td>
                    <td>
                      <strong v-if="c.capitano" class="cap-corona">Capitano</strong>
                      <select v-else class="cap-campo" :value="c.risposta" :aria-label="`Risposta di ${c.nome}`" :disabled="!!occupato" @change="cambiaRisposta(c, $event.target.value)">
                        <option v-for="[v, t] in RISPOSTE" :key="v" :value="v">{{ t }}</option>
                      </select>
                    </td>
                    <td><input class="cap-campo cap-campo--nota" type="text" maxlength="500" :value="c.note" :title="c.note" :aria-label="`Nota su ${c.nome}`" @change="cambiaNote(c, $event.target.value)" /></td>
                    <td class="cap-azioni">
                      <span v-if="c.squadra" class="muto piccolo">Guida {{ c.squadra }}</span>
                      <button v-else-if="c.capitano" type="button" class="btn btn--linea" :disabled="!!occupato" @click="togliCorona(c)">Togli</button>
                      <template v-else>
                        <button type="button" class="btn" :class="{ 'btn--linea': gruppo.chiave !== 'gioco' }" :disabled="!!occupato || !c.iscritto" :title="c.iscritto ? null : 'Prima deve essere iscritto al FantaAge'" @click="incorona(c)">Incorona</button>
                        <button type="button" class="cap-x" :disabled="!!occupato" :aria-label="`Togli ${c.nome} dall'elenco`" title="Togli dall'elenco" @click="togli(c)">×</button>
                      </template>
                    </td>
                  </tr>
                </tbody>
                <tfoot v-if="conti.length">
                  <tr>
                    <th scope="row">Possono<span class="muto piccolo cap-sotto">su {{ inGioco.length }} in gioco</span></th>
                    <td v-for="g in conti" :key="g.iso" class="cap-g">
                      <span class="cap-conto" :style="calore(g)">{{ g.si }}</span>
                      <span class="muto piccolo cap-sotto">{{ g.forse ? `${g.forse} forse` : g.vuoti ? `${g.vuoti} non so` : `${g.no} no` }}</span>
                      <span v-if="g.riserve" class="muto piccolo cap-sotto">+{{ g.riserve }} ris.</span>
                      <button v-if="dati.dataAsta !== g.iso" type="button" class="cap-fissa" :disabled="!!occupato" :aria-label="`Fissa l'asta per ${lungo(g.iso)}`" @click="fissa(g.iso)">Fissa</button>
                      <strong v-else class="cap-corona piccolo">Asta</strong>
                    </td>
                    <td colspan="3"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          <div class="cap-strumenti">
            <form class="cap-modulo" @submit.prevent="aggiungi">
              <label for="cap-nuovo">Aggiungi un candidato</label>
              <div class="cap-modulo__riga">
                <input id="cap-nuovo" v-model="nuovo" class="cerca" list="cap-utenti" placeholder="Nome Discord" autocomplete="off" @focus="caricaUtenti" />
                <button type="submit" class="btn btn--linea" :disabled="!nuovo.trim() || !!occupato">Aggiungi</button>
              </div>
              <datalist id="cap-utenti"><option v-for="u in aggiungibili" :key="u.idDiscord" :value="u.nome">{{ u.iscritto ? 'iscritto' : 'non iscritto' }}</option></datalist>
            </form>
            <form class="cap-modulo" @submit.prevent="aggiungiData">
              <label for="cap-data">Giorni proposti</label>
              <div class="cap-modulo__riga">
                <input id="cap-data" v-model="nuovaData" class="cerca" type="date" />
                <button type="submit" class="btn btn--linea" :disabled="!nuovaData || !!occupato">Aggiungi</button>
              </div>
              <ul v-if="dati.date.length" class="cap-date">
                <li v-for="iso in dati.date" :key="iso">{{ breve(iso) }}<button type="button" class="cap-x" :disabled="!!occupato" :aria-label="`Togli ${lungo(iso)}`" @click="togliData(iso)">×</button></li>
              </ul>
            </form>
          </div>
        </template>
      </template>
    </StatoDati>
  </div>
</template>

<style scoped>
.cap { --cap-forse: oklch(80% 0.14 85); }
:root[data-tema="chiaro"] .cap { --cap-forse: oklch(58% 0.12 75); }
.cap :deep(.stato-dati) { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-xl); }
.cap-avviso { min-height: 1.4em; margin-top: calc(var(--space-md) * -1); margin-bottom: calc(var(--space-xl) * -1 + var(--space-xs)); color: var(--color-success); font-size: var(--text-sm); }
.cap-avviso--male { color: var(--color-error); }

.cap-data { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-md) var(--space-xl);
  padding: var(--space-lg); background: var(--color-paper-2); border-radius: var(--radius-card); }
.cap-data > div { display: grid; gap: var(--space-2xs); min-width: 0; flex: 1 1 20rem; }
.cap-data--fissata { background: color-mix(in srgb, var(--color-accent) 16%, var(--color-paper-2)); }
.cap-data__giorno { font-size: var(--text-xl); font-weight: 400; letter-spacing: -0.02em; }

.cap-testa { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: var(--space-2xs) var(--space-lg); margin-bottom: var(--space-xs); }
.cap-testa h2 { margin: 0; }

/* relative: senza, l'etichetta nascosta «Azioni» esce dal riquadro che scorre e allarga la pagina sul telefono */
.cap-scorri { position: relative; }
.cap-scorri:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 4px; }
.cap-tabella th, .cap-tabella td { padding: var(--space-xs); vertical-align: middle; }
.cap-tabella tbody tr:hover { background: transparent; }
.cap-tabella .cap-g { width: 4.5rem; text-align: center; }
.cap-tabella thead .cap-g--migliore { color: var(--color-accent); }
.cap-tabella .cap-nome, .cap-tabella tfoot th { position: sticky; left: 0; z-index: var(--z-base); background: var(--color-paper); color: var(--color-ink); font-size: var(--text-md); padding-right: var(--space-md); }
.cap-nome > span { display: block; }
.cap-nome__testo { max-width: 15rem; overflow: hidden; text-overflow: ellipsis; }
.cap-sotto { display: block; white-space: nowrap; }
.cap-gruppo th { padding-top: var(--space-lg); color: var(--color-muted); }
.cap-gruppo--no .cap-nome__testo { color: var(--color-ink-2); }

/* miscele in srgb: in oklch il fondo blu sposta la tinta (il verde diventa azzurro, il rosso viola) */
/* il colore segue la risposta, e la parola c'è sempre: non si legge solo dal colore */
.cap-sera { width: 100%; min-width: 3.75rem; min-height: 40px; padding: 0; border: 0; border-radius: var(--radius-card); font-size: var(--text-sm); color: var(--color-ink); cursor: pointer;
  background: color-mix(in srgb, var(--tinta) 34%, var(--color-paper-2)); transition: background-color var(--dur-short) var(--ease-out); }
.cap-sera:hover:not(:disabled) { background: color-mix(in srgb, var(--tinta) 48%, var(--color-paper-2)); }
.cap-sera--disponibile { --tinta: var(--color-success); }
.cap-sera--forse { --tinta: var(--cap-forse); }
.cap-sera--indisponibile { --tinta: var(--color-error); }
.cap-sera--vuota { --tinta: var(--color-paper-2); color: var(--color-muted); box-shadow: inset 0 0 0 var(--rule-hair) var(--color-rule); }
.cap-sera:disabled { cursor: progress; }

.cap-tabella tfoot td { vertical-align: top; }
.cap-tabella tfoot th { vertical-align: top; font-weight: 400; }
/* da rosso a verde: quanti capitani su quelli in gioco */
.cap-conto { display: block; padding: var(--space-2xs) 0; border-radius: var(--radius-card); font-size: var(--text-lg); font-variant-numeric: tabular-nums;
  background: color-mix(in srgb, color-mix(in oklch, var(--color-success) var(--quota), var(--color-error)) 32%, var(--color-paper-2)); }
.cap-fissa { min-height: 32px; margin-top: var(--space-2xs); padding: 0 var(--space-xs); border: 0; background: transparent; color: var(--color-ink-2); font-size: var(--text-sm); text-decoration: underline; text-underline-offset: 0.16em; cursor: pointer; }
.cap-fissa:hover { color: var(--color-ink); }

.cap-corona { color: var(--color-accent); }
.cap-campo { min-height: 40px; padding: 0 var(--space-xs); border: var(--rule-hair) solid var(--color-rule-2); border-radius: var(--radius-card); background: var(--color-paper-2); color: var(--color-ink); font-size: var(--text-sm); }
.cap-campo--nota { width: 100%; min-width: 10rem; background: transparent; border-color: var(--color-rule); text-overflow: ellipsis; }
.cap-azioni { text-align: right; white-space: nowrap; }
.cap-x { width: 32px; min-height: 40px; border: 0; background: transparent; color: var(--color-muted); font-size: var(--text-lg); cursor: pointer; }
.cap-x:hover:not(:disabled) { color: var(--color-error); }
.cap-sera:focus-visible, .cap-fissa:focus-visible, .cap-campo:focus-visible, .cap-x:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }

.cap-mie { list-style: none; margin: 0; padding: 0; max-width: 34rem; }
.cap-mie li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-xs); padding: var(--space-xs) 0; border-bottom: var(--rule-hair) solid var(--color-rule); }
.cap-mie .cap-si--disponibile[aria-pressed="true"] { background: color-mix(in srgb, var(--color-success) 30%, var(--color-paper-3)); }
.cap-mie .cap-si--forse[aria-pressed="true"] { background: color-mix(in srgb, var(--cap-forse) 30%, var(--color-paper-3)); }
.cap-mie .cap-si--indisponibile[aria-pressed="true"] { background: color-mix(in srgb, var(--color-error) 30%, var(--color-paper-3)); }

.cap-strumenti { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-xl); align-items: start; }
.cap-modulo { display: grid; gap: var(--space-xs); }
.cap-modulo__riga { display: flex; gap: var(--space-xs); }
.cap-date { list-style: none; display: flex; flex-wrap: wrap; gap: 0 var(--space-md); margin: 0; padding: 0; color: var(--color-ink-2); }
.cap-date li { display: inline-flex; align-items: center; }

@media (max-width: 760px) {
  .cap-strumenti { grid-template-columns: minmax(0, 1fr); }
  .cap-nome__testo { max-width: 8.5rem; }
  .cap-data .btn { width: 100%; }
}
</style>
