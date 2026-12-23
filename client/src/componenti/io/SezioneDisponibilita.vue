<script setup>
// «La tua pagina», le sere in cui puoi giocare: i prossimi 14 giorni con Sì, Forse e No, salvati a ogni clic.
// Sta in cima alla pagina di tutti e carica i suoi dati da sola (/api/disponibilita/mie), così funziona anche se il resto dà errore.
import { ref, computed, onMounted } from 'vue'
import { api, apiPut } from '../../api.js'
import StatoDati from '../StatoDati.vue'

// solo gli iscritti vedono l'invito a segnare le sere e hanno un capitano che le guarda
defineProps({ iscritto: Boolean })

const disponibilita = ref({})
const caricamento = ref(true)
const errore = ref('')
const erroreSalva = ref('')

async function carica() {
  caricamento.value = true
  errore.value = ''
  try {
    const d = await api('disponibilita/mie')
    disponibilita.value = Object.fromEntries(d.map((r) => [String(r.data).slice(0, 10), { stato: r.stato, fasciaOraria: r.fasciaOraria, note: r.note }]))
  } catch (e) {
    errore.value = e.message
  } finally {
    caricamento.value = false
  }
}
onMounted(carica)

const giorni = computed(() => {
  const fmt = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })
  const oggi = new Date()
  oggi.setHours(12, 0, 0, 0)
  return Array.from({ length: 14 }, (_, i) => {
    const d = new Date(oggi)
    d.setDate(oggi.getDate() + i)
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return { iso, etichetta: fmt.format(d), weekend: d.getDay() === 0 || d.getDay() === 6 }
  })
})
const segnate = computed(() => giorni.value.filter((g) => disponibilita.value[g.iso]?.stato).length)

const salvando = ref(null)
async function segna(iso, stato) {
  salvando.value = iso
  erroreSalva.value = ''
  const prima = disponibilita.value[iso]
  // subito a video, poi al server; se il server dice no si torna com'era
  disponibilita.value = { ...disponibilita.value, [iso]: { ...(prima ?? {}), stato } }
  try {
    await apiPut('disponibilita', { data: iso, stato, fasciaOraria: stato === 'indisponibile' ? null : (prima?.fasciaOraria || '21:00'), note: prima?.note || null })
  } catch (e) {
    disponibilita.value = { ...disponibilita.value, [iso]: prima }
    erroreSalva.value = `Non salvato: ${e.message}`
  } finally {
    salvando.value = null
  }
}
</script>

<template>
  <section class="io-sezione" aria-labelledby="io-quando">
    <div class="io-sezione__testa">
      <h2 id="io-quando">Quando puoi giocare</h2>
      <span v-if="!caricamento && !errore" class="muto piccolo">{{ segnate }} {{ segnate === 1 ? 'sera segnata' : 'sere segnate' }} su 14</span>
    </div>
    <StatoDati :caricamento="caricamento" :errore="errore" :vuoto="false" :righe="4" @riprova="carica">
      <div class="io-riquadro" :class="{ 'io-riquadro--accento': iscritto && !segnate }">
        <p v-if="iscritto && !segnate" class="io-grande">Non hai ancora segnato nessuna sera.</p>
        <p class="io-quando__come">Per ogni sera premi Sì, Forse o No. Si salva da solo{{ iscritto ? ' e il tuo capitano lo vede subito' : '' }}.</p>
        <p v-if="erroreSalva" class="avviso-riga avviso-riga--err io-quando__errore" role="alert">{{ erroreSalva }}</p>
        <ul class="io-sere">
          <li v-for="g in giorni" :key="g.iso" :class="{ 'io-sere--we': g.weekend }">
            <span class="io-sere__giorno">{{ g.etichetta }}</span>
            <div class="scelta" role="group" :aria-label="`Disponibilità di ${g.etichetta}`">
              <button type="button" :aria-pressed="disponibilita[g.iso]?.stato === 'disponibile'" :disabled="salvando === g.iso" @click="segna(g.iso, 'disponibile')">Sì</button>
              <button type="button" :aria-pressed="disponibilita[g.iso]?.stato === 'forse'" :disabled="salvando === g.iso" @click="segna(g.iso, 'forse')">Forse</button>
              <button type="button" :aria-pressed="disponibilita[g.iso]?.stato === 'indisponibile'" :disabled="salvando === g.iso" @click="segna(g.iso, 'indisponibile')">No</button>
            </div>
          </li>
        </ul>
      </div>
    </StatoDati>
  </section>
</template>

<style scoped>
.io-quando__come { margin: 0; color: var(--color-ink-2); }
.io-quando__errore { margin: 0; }
</style>
