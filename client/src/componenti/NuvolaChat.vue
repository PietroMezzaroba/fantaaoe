<script setup>
// Chat dell'asta a nuvoletta: un tasto tondo in basso che apre e chiude il riquadro. C'è su tutte le pagine, mentre l'asta è in corso.
// Il riquadro resta montato anche da chiuso, così i messaggi non si perdono e il tasto conta quelli nuovi.
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import ChatAsta from './ChatAsta.vue'

const route = useRoute()
// dove si offre, si prova o si gestisce l'asta: sul telefono la nuvoletta coprirebbe i tasti
const operativa = computed(() => ['/asta/inizia', '/asta/gestisci', '/asta/guida'].includes(route.path))

const aperta = ref(false)
const nuovi = ref(0)
const chat = ref(null)
const tasto = ref(null)

const suMessaggio = () => { if (!aperta.value) nuovi.value++ }
async function apri() {
  aperta.value = true
  nuovi.value = 0
  await nextTick()
  chat.value?.mostra()
}
async function chiudi() {
  aperta.value = false
  await nextTick()
  tasto.value?.focus()
}
const suTasto = (e) => { if (e.key === 'Escape' && aperta.value && !document.querySelector('[aria-modal="true"]')) chiudi() }
onMounted(() => window.addEventListener('keydown', suTasto))
onBeforeUnmount(() => window.removeEventListener('keydown', suTasto))
</script>

<template>
  <div class="chatmobile" :class="{ 'chatmobile--operativa': operativa }">
    <div v-show="aperta" id="chatmobile-riquadro" class="chatmobile__riquadro">
      <ChatAsta ref="chat" @messaggio="suMessaggio">
        <button type="button" class="chatmobile__chiudi" aria-label="Riduci la chat" title="Riduci la chat" @click="chiudi">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 6l5 5 5-5" /></svg>
        </button>
      </ChatAsta>
    </div>
    <button
      v-show="!aperta" ref="tasto" type="button" class="chatmobile__tasto" aria-controls="chatmobile-riquadro" :aria-expanded="aperta"
      :aria-label="nuovi ? `Apri la chat, messaggi nuovi: ${nuovi}` : 'Apri la chat'" title="Chat dell'asta" @click="apri"
    >
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" /></svg>
      <span v-if="nuovi" class="chatmobile__nuovi" aria-hidden="true">{{ nuovi > 99 ? '99+' : nuovi }}</span>
    </button>
  </div>
</template>

<style scoped>
/* a sinistra: a destra ci sono i tasti delle offerte e gli ELO dei giocatori */
.chatmobile { position: fixed; left: var(--space-md); bottom: calc(var(--space-md) + env(safe-area-inset-bottom, 0px)); z-index: var(--z-sticky); }
/* sul telefono coprirebbe la casella e i tasti dell'offerta: lì la chat non c'è, si legge dalla pagina Asta */
@media (max-width: 820px) { .chatmobile--operativa { display: none; } }
.chatmobile__tasto {
  position: relative; display: grid; place-items: center; width: 3.5rem; height: 3.5rem; padding: 0; border: 0; border-radius: 50%;
  background: var(--color-accent); color: var(--color-paper); cursor: pointer; box-shadow: 0 4px 16px oklch(10% 0.02 255 / 0.5);
}
.chatmobile__tasto svg { fill: currentColor; }
.chatmobile__nuovi {
  position: absolute; top: -4px; right: -4px; min-width: 1.5rem; padding: 0 5px; border-radius: 1rem; line-height: 1.5rem;
  font-size: var(--text-xs, 0.75rem); font-weight: 700; font-variant-numeric: tabular-nums; background: oklch(52% 0.2 25); color: white;
}
.chatmobile__riquadro { width: min(22rem, calc(100vw - 2 * var(--space-md))); height: min(28rem, calc(100dvh - 8rem)); box-shadow: 0 8px 32px oklch(10% 0.02 255 / 0.6); border-radius: var(--radius-card); }
.chatmobile__chiudi { display: grid; place-items: center; width: 2.75rem; height: 2.25rem; margin-left: auto; padding: 0; border: 0; background: none; color: var(--color-ink-2); cursor: pointer; }
.chatmobile__chiudi:hover { color: var(--color-ink); }
.chatmobile__chiudi svg { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
</style>
