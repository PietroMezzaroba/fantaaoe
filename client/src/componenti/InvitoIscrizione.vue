<script setup>
// Dopo «Accedi con Discord», chi non è ancora iscritto deve trovarsi davanti il bottone «Iscriviti» senza cercarlo:
//  - un avviso in cima a ogni pagina finché le iscrizioni sono aperte e non sei iscritto;
//  - se arrivi dal bottone «Accedi con Discord e iscriviti» (?iscriviti=1 nell'indirizzo), la conferma si apre da sola.
// Il 05/12/2026 sei persone erano entrate con Discord senza iscriversi: entrare non basta, serve il clic su Iscriviti.
import { watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { sessione } from '../sessione.js'
import { iscrizione, caricaIscrizione, apriIscrizione } from '../iscrizione.js'
import ConfermaIscrizione from './ConfermaIscrizione.vue'

const route = useRoute()
const router = useRouter()

watch(() => sessione.autenticato, (dentro) => { if (dentro) caricaIscrizione() }, { immediate: true })

// ritorno dal login partito per iscriversi: apre la conferma e toglie ?iscriviti=1 dall'indirizzo
watch(
  () => [route.query.iscriviti, sessione.autenticato, iscrizione.caricata],
  ([vuole, dentro, pronta]) => {
    if (vuole !== '1' || !dentro || !pronta) return
    const { iscriviti, ...resto } = route.query
    router.replace({ query: resto })
    if (iscrizione.aperte && !iscrizione.giaIscritto) apriIscrizione()
  },
  { immediate: true },
)

function chiudi() {
  iscrizione.finestra = false
  caricaIscrizione() // se si è appena iscritto l'avviso sparisce
}
</script>

<template>
  <div v-if="sessione.autenticato && iscrizione.aperte && !iscrizione.giaIscritto" class="invito-iscrizione" role="status">
    <div class="container invito-iscrizione__dentro">
      <p><strong>Non sei ancora iscritto alla sesta edizione.</strong> Entrare con Discord non basta: conferma l'iscrizione.</p>
      <button type="button" class="btn" @click="apriIscrizione">Iscriviti</button>
    </div>
  </div>
  <ConfermaIscrizione :aperta="iscrizione.finestra" @chiudi="chiudi" />
</template>

<style scoped>
.invito-iscrizione {
  background: color-mix(in oklch, var(--color-accent) 16%, var(--color-paper-2));
  border-bottom: var(--rule-hair) solid var(--color-rule);
}
.invito-iscrizione__dentro { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-sm); padding-block: var(--space-sm); }
.invito-iscrizione__dentro p { margin: 0; }
</style>
