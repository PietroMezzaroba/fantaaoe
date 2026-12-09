<script setup>
// Avviso in diretta quando qualcuno si iscrive al FantaAge (evento «nuovaIscrizione» del canale in tempo reale):
// un corno e un riquadro in basso a sinistra per 6 secondi (si ferma col mouse sopra). Chi si è iscritto non lo vede.
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { ascoltaIscrizioni } from '../astaLive.js'
import { sessione } from '../sessione.js'
import { suonoCorno } from '../suoni.js'

const route = useRoute()
const avvisi = ref([]) // { id, nick }
let prossimo = 1
const timer = new Map()

function chiudi(id) {
  clearTimeout(timer.get(id))
  timer.delete(id)
  avvisi.value = avvisi.value.filter((a) => a.id !== id)
}
function ferma(id) {
  clearTimeout(timer.get(id))
}
function programma(id) {
  clearTimeout(timer.get(id))
  timer.set(id, setTimeout(() => chiudi(id), 6000))
}

let smetti = () => {}
onMounted(() => {
  smetti = ascoltaIscrizioni(({ nick } = {}) => {
    if (!nick || nick === sessione.nome) return
    const id = prossimo++
    avvisi.value = [...avvisi.value.slice(-2), { id, nick }]
    programma(id)
    suonoCorno()
  })
})
onBeforeUnmount(() => {
  smetti()
  timer.forEach((t) => clearTimeout(t))
})
</script>

<template>
  <div class="avvisi-iscrizione" aria-live="polite">
    <TransitionGroup name="avviso">
      <div
        v-for="a in avvisi"
        :key="a.id"
        class="avviso-iscrizione"
        @mouseenter="ferma(a.id)"
        @mouseleave="programma(a.id)"
        @focusin="ferma(a.id)"
        @focusout="programma(a.id)"
      >
        <span class="avviso-iscrizione__testo"><strong>{{ a.nick }}</strong> si è appena iscritto al FantaAge</span>
        <RouterLink v-if="!route.path.startsWith('/iscritti')" to="/iscritti" class="avviso-iscrizione__link">Iscritti</RouterLink>
        <button type="button" class="avviso-iscrizione__chiudi" aria-label="Chiudi l'avviso" @click="chiudi(a.id)">×</button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.avvisi-iscrizione {
  position: fixed; left: var(--space-md); bottom: var(--space-md); z-index: var(--z-toast);
  display: flex; flex-direction: column; gap: var(--space-xs); pointer-events: none;
}
.avviso-iscrizione {
  pointer-events: auto; display: flex; align-items: center; gap: var(--space-sm);
  max-width: min(26rem, calc(100vw - 2 * var(--space-md)));
  padding: var(--space-sm) var(--space-md);
  background: var(--color-paper-2); color: var(--color-ink);
  border: var(--rule-hair) solid var(--color-rule); border-left: 3px solid var(--color-fuoco);
  border-radius: var(--radius-card);
  box-shadow: 0 8px 24px oklch(0% 0 0 / 0.28);
  font-size: var(--text-sm);
}
.avviso-iscrizione__testo { flex: 1; }
.avviso-iscrizione__link { color: var(--color-accent); white-space: nowrap; }
.avviso-iscrizione__chiudi {
  all: unset; cursor: pointer; padding: 0 var(--space-2xs); color: var(--color-muted); font-size: 1.1em; line-height: 1;
}
.avviso-iscrizione__chiudi:hover { color: var(--color-ink); }
.avviso-iscrizione__chiudi:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }
.avviso-enter-active { transition: transform var(--dur-long) var(--ease-out), opacity var(--dur-long) var(--ease-out); }
.avviso-leave-active { transition: opacity var(--dur-short) var(--ease-in); }
.avviso-enter-from { opacity: 0; transform: translateY(12px); }
.avviso-leave-to { opacity: 0; }
@media (prefers-reduced-motion: reduce) {
  .avviso-enter-active { transition: opacity 150ms linear; }
  .avviso-enter-from { transform: none; }
}
</style>
