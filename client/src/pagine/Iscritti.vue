<script setup>
// Elenco pubblico degli iscritti alla 6ª edizione: chi c'è già, con che ELO 1v1 e quando si è iscritto.
// Dati: GET /api/iscritti (pubblico, senza login).
import { ref, computed, onMounted } from 'vue'
import { api, elo, data } from '../api.js'
import { statoIscrizioni, TESTO_ISCRIZIONI } from '../torneo.js'
import StatoDati from '../componenti/StatoDati.vue'

const testoDate = TESTO_ISCRIZIONI[statoIscrizioni()]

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

const righe = computed(() => {
  const q = cerca.value.trim().toLowerCase()
  return iscritti.value.filter((i) => !q || (i.nick || '').toLowerCase().includes(q))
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
            <th scope="col">Giocatore</th>
            <th scope="col" class="num">ELO 1v1</th>
            <th scope="col" class="num nascondi-stretto">Fascia</th>
            <th scope="col">Stato</th>
            <th scope="col" class="num nascondi-stretto">Iscritto</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="i in righe" :key="i.nick + (i.iscrittoIl || '')">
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
