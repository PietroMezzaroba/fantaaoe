<script setup>
// Finestra per admin e streamer: data e risultato di una sfida. Si salvano insieme.
import { ref } from 'vue'
import { apiPut } from '../api.js'
import { nomeCorto } from '../gironi.js'
import FinestraModale from './FinestraModale.vue'

const props = defineProps({ sfida: { type: Object, required: true }, nome1: { type: String, required: true }, nome2: { type: String, required: true } })
const emit = defineEmits(['chiudi', 'salvata'])

const ESITI = [[3, 0], [2, 1], [1, 2], [0, 3]]
// il campo datetime-local vuole l'ora locale senza fuso: AAAA-MM-GGTHH:MM
function perCampo(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
const quando = ref(perCampo(props.sfida.quando))
const vinte1 = ref(props.sfida.vinte1)
const salvando = ref(false)
const errore = ref('')

async function salva() {
  salvando.value = true
  errore.value = ''
  try {
    const nuova = await apiPut(`sfide/${props.sfida.id}`, {
      quando: quando.value ? new Date(quando.value).toISOString() : null,
      vinte1: vinte1.value,
      vinte2: vinte1.value == null ? null : 3 - vinte1.value,
      aggiornataIl: props.sfida.aggiornataIl,
    })
    emit('salvata', nuova)
  } catch (e) {
    errore.value = e.message
  } finally {
    salvando.value = false
  }
}
</script>

<template>
  <FinestraModale :titolo="`${nomeCorto(nome1)} – ${nomeCorto(nome2)}, fascia ${sfida.fascia}`" @chiudi="emit('chiudi')">
    <form class="msf" @submit.prevent="salva">
      <label class="campo"><span>Data e ora (vuoto: da fissare)</span>
        <input v-model="quando" type="datetime-local" class="cerca" />
      </label>
      <fieldset>
        <legend>Risultato</legend>
        <label class="msf__voce"><input v-model="vinte1" type="radio" name="esito" :value="null" /><span>Non ancora giocata</span></label>
        <label v-for="[a, b] in ESITI" :key="a" class="msf__voce">
          <input v-model="vinte1" type="radio" name="esito" :value="a" />
          <span><b class="num">{{ a }}–{{ b }}</b> vince {{ nomeCorto(a > b ? nome1 : nome2) }}</span>
        </label>
      </fieldset>
      <p v-if="errore" class="avviso-riga avviso-riga--err" role="alert">{{ errore }}</p>
      <div class="msf__azioni">
        <button type="button" class="btn btn--linea" :disabled="salvando" @click="emit('chiudi')">Annulla</button>
        <button type="submit" class="btn" :disabled="salvando">{{ salvando ? 'Salvo…' : 'Salva' }}</button>
      </div>
    </form>
  </FinestraModale>
</template>

<style scoped>
.msf { display: grid; gap: var(--space-md); }
.msf .cerca { width: 100%; flex: none; }
.msf fieldset { border: 0; margin: 0; padding: 0; display: grid; }
.msf legend { padding: 0 0 var(--space-2xs); font-size: var(--text-sm); color: var(--color-ink-2); }
.msf__voce { display: flex; align-items: center; gap: var(--space-sm); min-height: 40px; cursor: pointer; }
.msf__voce input { width: 18px; height: 18px; accent-color: var(--color-accent); }
.msf .avviso-riga { margin: 0; }
.msf__azioni { display: flex; justify-content: flex-end; gap: var(--space-xs); }
</style>
