<script setup>
// Striscia in cima alla home mentre l'asta è in corso: chi è all'asta, a quanto sta, chi è in testa e quanto manca.
// Pubblica, si aggiorna da sola (SignalR): lo stato arriva già pronto dentro ogni evento, senza altre richieste.
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { api } from '../api.js'
import { ascoltaAsta } from '../astaLive.js'
import { moneta, caricaValuta } from '../valuta.js'
import { sessione } from '../sessione.js'
import NumeroVivo from './NumeroVivo.vue'

const p = ref(null) // ultimo stato delle puntate ricevuto
const nomi = ref({}) // id capitano -> nome
const scarto = ref(0) // differenza tra l'orologio del server e quello del browser
const adesso = ref(Date.now())

function applica(d) {
  p.value = d
  if (d.oraServerMs) scarto.value = d.oraServerMs - Date.now()
}
async function leggi() {
  try {
    applica(await api('asta/puntate'))
  } catch {
    /* resta quanto già mostrato: il prossimo evento lo aggiorna */
  }
}
async function leggiCapitani() {
  try {
    nomi.value = Object.fromEntries((await api('asta/squadre')).map((s) => [s.idCapitano, s.capitano]))
  } catch {
    /* senza nomi si vedono comunque giocatore e puntata */
  }
}

let smetti = () => {}
onMounted(() => {
  caricaValuta()
  leggiCapitani()
  leggi()
  smetti = ascoltaAsta({ suEvento: (e) => e.puntate && applica(e.puntate), suRiconnesso: leggi })
})

// il conto alla rovescia gira solo mentre il timer è attivo: a video i secondi interi, bastano quattro letture al secondo
let ticker = null
watch(() => p.value?.scadenzaMs ?? null, (v) => {
  clearInterval(ticker)
  ticker = null
  adesso.value = Date.now()
  if (v) ticker = setInterval(() => { adesso.value = Date.now() }, 250)
})
onBeforeUnmount(() => {
  clearInterval(ticker)
  smetti()
})

const inPausa = computed(() => p.value?.residuoMs != null)
const secondi = computed(() => {
  if (inPausa.value) return Math.ceil(p.value.residuoMs / 1000)
  if (p.value?.scadenzaMs == null) return null
  return Math.max(0, Math.ceil((p.value.scadenzaMs - (adesso.value + scarto.value)) / 1000))
})
const inOfferta = computed(() => p.value?.fase === 'fase di acquisto' && !!p.value.giocatore)
const venduto = computed(() => p.value?.fase === 'acquisto fatto' && !!p.value.giocatore)
const inTesta = computed(() => nomi.value[p.value?.idMigliore] ?? null)
const diTurno = computed(() => (p.value?.fase === 'chiamata giocatore' ? nomi.value[p.value.idChiamante] ?? null : null))
const eCapitano = computed(() => sessione.autenticato && sessione.ruoli.includes('capitano'))
</script>

<template>
  <section class="diretta" aria-labelledby="diretta-titolo">
    <div class="container diretta__dentro">
      <h2 id="diretta-titolo" class="diretta__titolo">Asta in corso</h2>

      <div class="diretta__fatto" aria-live="polite">
        <template v-if="inOfferta || venduto">
          <p class="diretta__nome">{{ p.giocatore }} <span class="diretta__elo">ELO {{ p.eloGiocatore }}</span></p>
          <p class="diretta__nota">
            <template v-if="venduto">{{ inTesta ? `Va a ${inTesta}` : 'Venduto' }}</template>
            <template v-else>{{ inTesta ? `In testa ${inTesta}` : 'Offerte aperte' }}</template>
          </p>
        </template>
        <template v-else>
          <p class="diretta__nome">{{ diTurno ? `Tocca a ${diTurno}` : 'Si sta per cominciare' }}</p>
          <p class="diretta__nota">{{ diTurno ? 'Deve chiamare il prossimo giocatore' : 'La prima chiamata arriva tra poco' }}</p>
        </template>
      </div>

      <p v-if="inOfferta || venduto" class="diretta__numero">
        <strong><NumeroVivo :valore="p.puntataMassima" :durata="400" /></strong><span>{{ moneta.nome }}</span>
      </p>
      <p v-if="inOfferta && secondi !== null" class="diretta__numero" :class="{ urgente: secondi <= 5 && !inPausa }" role="timer">
        <strong>{{ secondi }}</strong><span>{{ inPausa ? 'in pausa' : 'secondi' }}</span>
      </p>

      <div class="diretta__azioni">
        <RouterLink v-if="eCapitano" to="/asta/inizia" class="btn btn--grande">Entra e fai offerte</RouterLink>
        <RouterLink to="/asta" class="btn btn--grande" :class="{ 'btn--linea': eCapitano }">Guarda l'asta</RouterLink>
      </div>
    </div>
  </section>
</template>

<style scoped>
.diretta { background: var(--color-paper-2); border-bottom: 2px solid var(--color-accent); }
.diretta__dentro { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-md) var(--space-xl); padding-block: var(--space-md); }
.diretta__titolo { margin: 0; font-size: var(--text-md); font-weight: 600; color: var(--color-accent); }
.diretta__fatto { flex: 1 1 16rem; min-width: 0; }
.diretta__fatto p, .diretta__numero { margin: 0; }
.diretta__nome { font-size: var(--text-xl); font-weight: 600; overflow-wrap: anywhere; line-height: 1.2; }
.diretta__elo { font-size: var(--text-sm); font-weight: 400; color: var(--color-ink-2); white-space: nowrap; }
.diretta__nota { color: var(--color-ink-2); }
.diretta__numero { display: grid; justify-items: center; min-width: 4.5rem; line-height: 1.1; }
.diretta__numero strong { font-size: var(--text-3xl); font-weight: 700; font-variant-numeric: tabular-nums; }
.diretta__numero span { font-size: var(--text-sm); color: var(--color-ink-2); }
.diretta__numero.urgente strong { color: var(--color-error); }
.diretta__numero strong :deep(span) { font-size: inherit; color: inherit; }
.diretta__azioni { display: flex; flex-wrap: wrap; gap: var(--space-sm); }
@media (max-width: 640px) { .diretta__azioni, .diretta__azioni .btn { width: 100%; justify-content: center; } }
</style>
