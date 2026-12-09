<script setup>
// Elenco pubblico degli iscritti alla 6ª edizione: chi c'è già, con che ELO 1v1 e quando si è iscritto.
// Dati: GET /api/iscritti (pubblico, senza login).
// Ogni colonna si ordina con un clic sul titolo (un secondo clic inverte il verso); ordine e verso stanno nell'indirizzo,
// così un link condiviso apre la stessa vista. Senza scelta resta l'ordine di iscrizione.
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, elo, data } from '../api.js'
import { statoIscrizioni, TESTO_ISCRIZIONI } from '../torneo.js'
import StatoDati from '../componenti/StatoDati.vue'
import { ascoltaIscrizioni } from '../astaLive.js'

const testoDate = TESTO_ISCRIZIONI[statoIscrizioni()]
const route = useRoute()
const router = useRouter()

const perNome = (a, b) => (a.nick || '').localeCompare(b.nick || '', 'it', { sensitivity: 'base' })
const fasciaVera = (i) => (i.fascia && i.fascia !== 'da_calcolare' ? i.fascia : null)
const inFondo = (a, b) => (a == null) - (b == null) // i valori mancanti vanno sempre in fondo, in tutti e due i versi

// verso: quello del primo clic. confronta: ordine "su" (crescente); per "giù" si inverte, tenendo i vuoti in fondo.
const colonne = [
  { chiave: 'giocatore', titolo: 'Giocatore', verso: 'su', confronta: perNome },
  { chiave: 'elo', titolo: 'ELO 1v1', classe: 'num', verso: 'giu', valore: (i) => i.elo1v1 },
  { chiave: 'fascia', titolo: 'Fascia', classe: 'num nascondi-stretto', verso: 'su', valore: fasciaVera, poi: (a, b) => (a.seeding || 0) - (b.seeding || 0) },
  { chiave: 'stato', titolo: 'Stato', verso: 'su', valore: (i) => (i.stato === 'validato' ? 0 : 1) },
  { chiave: 'iscritto', titolo: 'Iscritto', classe: 'num nascondi-stretto', verso: 'su', valore: (i) => i.iscrittoIl },
]
const colonna = computed(() => colonne.find((c) => c.chiave === route.query.ordine) ?? null)
const verso = computed(() => (['su', 'giu'].includes(route.query.verso) ? route.query.verso : colonna.value?.verso ?? 'su'))

function ordinaPer(c) {
  const stessa = colonna.value?.chiave === c.chiave
  const nuovo = stessa ? (verso.value === 'su' ? 'giu' : 'su') : c.verso
  const q = { ...route.query, ordine: c.chiave, verso: nuovo === c.verso ? undefined : nuovo }
  if (q.verso === undefined) delete q.verso
  router.replace({ query: q })
}
const ariaSort = (c) => (colonna.value?.chiave === c.chiave ? (verso.value === 'su' ? 'ascending' : 'descending') : 'none')

const iscritti = ref([])
const caricamento = ref(true)
const errore = ref('')
const cerca = ref('')

async function carica() {
  caricamento.value = true
  errore.value = ''
  try {
    iscritti.value = await api('iscritti')
  } catch (e) {
    errore.value = e.message
  } finally {
    caricamento.value = false
  }
}
onMounted(carica)

// qualcuno si iscrive mentre la pagina è aperta: si rilegge l'elenco e la sua riga si illumina per un attimo
const nuovo = ref('')
let spegniNuovo = 0
const smetti = ascoltaIscrizioni(async ({ nick } = {}) => {
  try { iscritti.value = await api('iscritti') } catch { return }
  nuovo.value = nick || ''
  clearTimeout(spegniNuovo)
  spegniNuovo = setTimeout(() => { nuovo.value = '' }, 2600)
})
onBeforeUnmount(() => { smetti(); clearTimeout(spegniNuovo) })

const righe = computed(() => {
  const q = cerca.value.trim().toLowerCase()
  const lista = iscritti.value.filter((i) => !q || (i.nick || '').toLowerCase().includes(q))
  const c = colonna.value
  if (!c) return lista
  const segno = verso.value === 'su' ? 1 : -1
  return lista.slice().sort((a, b) => {
    if (c.confronta) return segno * c.confronta(a, b)
    const va = c.valore(a)
    const vb = c.valore(b)
    if (va == null || vb == null) return inFondo(va, vb) || perNome(a, b)
    const base = va < vb ? -1 : va > vb ? 1 : 0
    return segno * (base || (c.poi ? c.poi(a, b) : 0)) || perNome(a, b)
  })
})

const confermati = computed(() => iscritti.value.filter((i) => i.stato === 'validato').length)
</script>

<template>
  <div class="testa-pagina">
    <h1>Iscritti</h1>
    <p>Sesta edizione del Fanta Age: chi si è iscritto finora. {{ testoDate }}.</p>
  </div>

  <div class="strumenti">
    <label class="visually-hidden" for="cerca-iscritto">Cerca iscritto</label>
    <input id="cerca-iscritto" v-model="cerca" class="cerca" type="search" name="q" autocomplete="off" placeholder="Cerca un nickname" />
  </div>

  <StatoDati
    :caricamento="caricamento"
    :errore="errore"
    :vuoto="!righe.length"
    :righe="8"
    :testo-vuoto="cerca ? 'Nessun iscritto con questo nickname.' : 'Nessun iscritto per ora: puoi essere il primo.'"
    @riprova="carica"
  >
    <div class="tabella">
      <table>
        <caption class="visually-hidden">Iscritti alla 6ª edizione</caption>
        <thead>
          <tr>
            <th v-for="c in colonne" :key="c.chiave" scope="col" :class="c.classe" :aria-sort="ariaSort(c)">
              <button type="button" :aria-pressed="colonna?.chiave === c.chiave" @click="ordinaPer(c)">
                {{ c.titolo }}<span v-if="colonna?.chiave === c.chiave" aria-hidden="true">{{ verso === 'su' ? '↑' : '↓' }}</span>
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="i in righe" :key="i.nick + (i.iscrittoIl || '')" :class="{ 'riga-nuova': nuovo && i.nick === nuovo }">
            <td class="nome">
              <RouterLink v-if="i.playerId" :to="'/giocatore/' + i.playerId">{{ i.nick }}</RouterLink>
              <span v-else>{{ i.nick }}</span>
              <span v-if="i.squadra" class="clan">{{ i.squadra }}</span>
            </td>
            <td class="num">{{ elo(i.elo1v1) }}</td>
            <td class="num tenue nascondi-stretto">{{ i.fascia && i.fascia !== 'da_calcolare' ? i.fascia : '—' }}</td>
            <td>
              <span v-if="i.stato === 'validato'" class="tenue">Confermato</span>
              <span v-else class="muto">In attesa</span>
            </td>
            <td class="muto num nascondi-stretto">{{ data(i.iscrittoIl) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="muto piccolo" style="margin-top: var(--space-md)">
      {{ righe.length }} {{ righe.length === 1 ? 'iscritto' : 'iscritti' }}<template v-if="confermati && confermati !== righe.length"> · {{ confermati }} confermati</template>
    </p>
  </StatoDati>
</template>
