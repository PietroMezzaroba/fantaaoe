<script setup>
// Chat dell'asta, dentro la nuvoletta (NuvolaChat). Leggono tutti, scrive chi è entrato con Discord. I messaggi stanno solo nella
// memoria del server: niente storico. Admin e streamer hanno i comandi per togliere un messaggio, silenziare e chiudere.
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { sessione, accedi, linkAccesso } from '../sessione.js'
import { apriChat, scriviInChat, moderaChat } from '../astaLive.js'

const emit = defineEmits(['messaggio']) // un messaggio nuovo: la nuvoletta chiusa li conta

const MASSIMO = 200
const TENUTI = 200

const route = useRoute()
const pronta = ref(false)
const aperta = ref(true)
const puoScrivere = ref(false)
const puoModerare = ref(false)
const messaggi = ref([])
const testo = ref('')
const errore = ref('')
const inviando = ref(false)
const daLeggere = ref(0)
const menu = ref(null) // id del messaggio con i comandi di moderazione aperti
const elenco = ref(null)
const casella = ref(null)

// si scorre da soli solo se si era già in fondo: chi sta rileggendo non viene spostato
const inFondo = () => { const e = elenco.value; return !e || e.scrollHeight - e.scrollTop - e.clientHeight < 40 }
async function vaiInFondo() {
  await nextTick()
  if (elenco.value) elenco.value.scrollTop = elenco.value.scrollHeight
  daLeggere.value = 0
}
const suScorrimento = () => { if (inFondo()) daLeggere.value = 0 }

let chiudi = () => {}
onMounted(() => {
  chiudi = apriChat({
    suIngresso(s) {
      pronta.value = true
      aperta.value = s.aperta
      puoScrivere.value = s.puoScrivere
      puoModerare.value = s.puoModerare
      messaggi.value = s.messaggi
      vaiInFondo()
    },
    suMessaggio(m) {
      if (messaggi.value.some((x) => x.id === m.id)) return
      const segui = inFondo()
      messaggi.value.push(m)
      emit('messaggio')
      if (messaggi.value.length > TENUTI) messaggi.value.splice(0, messaggi.value.length - TENUTI)
      if (segui) vaiInFondo()
      else daLeggere.value++
    },
    suTolti(ids) { messaggi.value = messaggi.value.filter((m) => !ids.includes(m.id)) },
    suStato(v) { aperta.value = v },
  })
})
onBeforeUnmount(() => chiudi())

// da chiuso il riquadro non ha altezza: all'apertura si va in fondo e, con mouse e tastiera, si può scrivere subito
defineExpose({ mostra() {
  vaiInFondo()
  if (matchMedia('(pointer: fine)').matches) (casella.value ?? elenco.value)?.focus()
} })

const restano = computed(() => MASSIMO - testo.value.length)
async function invia() {
  if (inviando.value || !testo.value.trim()) return
  inviando.value = true
  errore.value = ''
  const motivo = await scriviInChat(testo.value)
  inviando.value = false
  if (motivo) errore.value = motivo
  else {
    testo.value = ''
    vaiInFondo()
  }
  await nextTick()
  casella.value?.focus()
}
function modera(azione, id) {
  menu.value = null
  moderaChat(azione, id)
}
const etichetta = { capitano: 'Capitano', streamer: 'Streamer', admin: 'Admin' }
const ora = (ms) => new Date(ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
</script>

<template>
  <section class="chat" aria-labelledby="chat-titolo">
    <div class="chat__testa">
      <h2 id="chat-titolo" class="chat__titolo">Chat</h2>
      <button v-if="puoModerare" type="button" class="btn btn--linea btn--sm" @click="moderaChat('ChatApri', !aperta)">
        {{ aperta ? 'Chiudi la chat' : 'Riapri la chat' }}
      </button>
      <slot />
    </div>

    <div class="chat__corpo">
      <ul ref="elenco" class="chat__elenco" role="log" aria-label="Messaggi della chat" tabindex="0" @scroll.passive="suScorrimento">
        <li v-for="m in messaggi" :key="m.id">
          <time class="chat__ora">{{ ora(m.quandoMs) }}</time>
          <span class="chat__testo">
            <strong class="chat__nome" :class="m.ruolo && `chat__nome--${m.ruolo}`" :title="etichetta[m.ruolo]">{{ m.nome }}</strong>
            <span v-if="m.ruolo" class="chat__ruolo">{{ etichetta[m.ruolo] }}</span>
            {{ m.testo }}
          </span>
          <button v-if="puoModerare" type="button" class="chat__altro" :aria-expanded="menu === m.id" :aria-label="`Modera il messaggio di ${m.nome}`" @click="menu = menu === m.id ? null : m.id">⋯</button>
          <span v-if="puoModerare && menu === m.id" class="chat__comandi">
            <button type="button" class="btn btn--linea btn--sm" @click="modera('ChatElimina', m.id)">Togli</button>
            <button type="button" class="btn btn--linea btn--sm" @click="modera('ChatSilenzia', m.id)">Silenzia 10 min</button>
          </span>
        </li>
        <li v-if="!messaggi.length" class="chat__vuoto">{{ pronta ? 'Ancora nessun messaggio.' : 'Collegamento alla chat…' }}</li>
      </ul>
      <button v-if="daLeggere" type="button" class="btn btn--sm chat__nuovi" @click="vaiInFondo">
        {{ daLeggere === 1 ? '1 messaggio nuovo' : `${daLeggere} messaggi nuovi` }} ↓
      </button>
    </div>

    <p v-if="!aperta" class="chat__nota">La chat è chiusa.</p>
    <form v-else-if="puoScrivere" class="chat__scrivi" @submit.prevent="invia">
      <input ref="casella" v-model="testo" class="campo" type="text" :maxlength="MASSIMO" placeholder="Scrivi un messaggio" aria-label="Messaggio" autocomplete="off" enterkeyhint="send" />
      <button type="submit" class="btn" :disabled="inviando || !testo.trim()">Invia</button>
    </form>
    <p v-else-if="sessione.autenticato" class="chat__nota">Scrive chi è nel server Discord di Age of Empires Italia.</p>
    <p v-else class="chat__nota"><a :href="linkAccesso(route.fullPath)" @click="accedi">Accedi con Discord</a> per scrivere.</p>
    <p v-if="errore" class="chat__errore" role="alert">{{ errore }}</p>
    <p v-else-if="aperta && restano <= 30" class="chat__nota">{{ restano }} caratteri rimasti</p>
  </section>
</template>

<style scoped>
.chat {
  display: flex; flex-direction: column; gap: var(--space-xs); height: 100%; min-height: 0; padding: var(--space-xs);
  background: var(--color-paper-2); border: var(--rule-hair) solid var(--color-rule-2); border-radius: var(--radius-card);
}
.chat__testa { display: flex; align-items: center; padding-left: var(--space-xs); flex-wrap: wrap; gap: var(--space-xs) var(--space-sm); }
.chat__titolo { margin: 0; font-size: var(--text-lg); font-weight: 600; }
.chat__corpo { position: relative; flex: 1 1 auto; min-height: 0; }
.chat__elenco { list-style: none; margin: 0; padding: 0; height: 100%; overflow-y: auto; overscroll-behavior: contain; font-size: var(--text-sm); }
.chat__elenco li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--space-xs); padding: 3px var(--space-xs); }
.chat__ora { flex: 0 0 auto; font-size: var(--text-xs); color: var(--color-muted); font-variant-numeric: tabular-nums; }
.chat__testo { flex: 1 1 0; min-width: 0; overflow-wrap: anywhere; line-height: 1.4; }
.chat__nome { font-weight: 600; color: var(--color-ink); margin-right: 0.25em; }
.chat__nome--capitano { color: oklch(72% 0.16 85); }
.chat__nome--streamer, .chat__nome--admin { color: var(--color-accent); }
.chat__ruolo { margin-right: 0.25em; padding: 0 5px; font-size: 0.7rem; color: var(--color-ink-2); border: var(--rule-hair) solid var(--color-rule-2); border-radius: var(--radius-card); }
.chat__altro { flex: 0 0 auto; min-width: 28px; min-height: 24px; padding: 0; border: 0; background: none; color: var(--color-muted); font: inherit; cursor: pointer; }
.chat__altro:hover { color: var(--color-ink); }
.chat__comandi { flex: 1 0 100%; display: flex; gap: var(--space-xs); justify-content: flex-end; padding-block: var(--space-2xs); }
.chat__vuoto { color: var(--color-muted); }
.chat__nuovi { position: absolute; left: 50%; bottom: var(--space-xs); transform: translateX(-50%); white-space: nowrap; }
.chat__scrivi { display: flex; gap: var(--space-xs); }
.chat__scrivi .campo { flex: 1 1 auto; min-width: 0; }
.chat__nota, .chat__errore { margin: 0; padding-inline: var(--space-xs); font-size: var(--text-sm); color: var(--color-ink-2); }
.chat__errore { color: var(--color-error); }
/* sul telefono 16px nella casella: sotto, iOS ingrandisce la pagina quando si scrive */
@media (max-width: 820px) { .chat__scrivi .campo { font-size: 1rem; } }
:root[data-tema='chiaro'] .chat__nome--capitano { color: oklch(48% 0.12 75); }
</style>
