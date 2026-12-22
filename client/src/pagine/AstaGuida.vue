<script setup>
// "Come si fa": le istruzioni dell'asta per i capitani, da leggere in due minuti anche dal telefono. Pubblica, senza accesso.
// I testi seguono quello che fa davvero il server (AstaController.cs): se cambiano timer, posti o riserva, vanno aggiornati qui.
import { ref, computed, onMounted } from 'vue'
import { api } from '../api.js'
import ProvaOfferta from '../componenti/ProvaOfferta.vue'

const ordine = ref([])
onMounted(async () => {
  try {
    ordine.value = (await api('asta/squadre')).filter((s) => s.capitano && s.ordine > 0).sort((a, b) => a.ordine - b.ordine)
  } catch {
    /* senza elenco resta la spiegazione del giro */
  }
})
const ultimo = computed(() => ordine.value.at(-1)?.capitano)
</script>

<template>
  <div class="guida">
    <header class="testa-pagina">
      <h1>Capitani, si fa così</h1>
      <p>Due minuti di lettura. Se hai fretta, leggi queste tre righe e prova i tasti.</p>
    </header>

    <ul class="guida__svelto">
      <li><strong>Un clic è un'offerta.</strong> Parte subito, senza conferma, e non si ritira.</li>
      <li><strong>Chiamare vuol dire offrire.</strong> Se nessuno rilancia, il giocatore è tuo a quel prezzo.</li>
      <li><strong>A zero secondi vince il più alto.</strong> Il sito assegna il giocatore e scala i Berlu da solo.</li>
    </ul>

    <ProvaOfferta />

    <h2>Prima dell'asta</h2>
    <ul class="guida__lista">
      <li>Usa il computer, se puoi. Dal telefono funziona, ma vedi meno cose insieme.</li>
      <li>Premi <b class="tasto">Accedi</b> in alto ed entra con il tuo solito Discord.</li>
      <li>Apri <RouterLink to="/asta/piano">Il tuo piano</RouterLink>: per ogni giocatore vedi quanto può costare e segni il tuo massimo. Lo vedi solo tu.</li>
    </ul>

    <h2>Durante l'asta</h2>
    <ol class="guida__passi">
      <li>
        <h3>Entra</h3>
        <p>Vai su <RouterLink to="/asta">Asta</RouterLink> e premi <b class="tasto">Entra e fai offerte</b>. Il tasto compare solo quando l'asta è partita. Il pallino vicino al tuo nome diventa verde.</p>
      </li>
      <li>
        <h3>Quando tocca a te, chiama un giocatore</h3>
        <p>La stella è accanto al tuo nome e i tasti <b class="tasto">Offri</b> nella lista si accendono. Scegli il giocatore, scrivi la prima puntata (almeno 1) e premi <b class="tasto">Fai la puntata</b>.</p>
      </li>
      <li>
        <h3>Quando chiama un altro, rilancia se ti interessa</h3>
        <p>I tre tasti con i numeri sono la puntata massima più 1, più 3 e più 5. Per un'altra cifra scrivila nella casella e premi <b class="tasto">Ok</b>. Se non ti interessa, non fare niente.</p>
        <p>La puntata più alta è la casella rossa. <strong>Se è la tua, fermati:</strong> premendo ancora alzi il prezzo a te stesso.</p>
      </li>
      <li>
        <h3>Guarda il tempo</h3>
        <p>30&nbsp;secondi dopo la chiamata. Ogni rilancio lo riporta a 15. Andando avanti con l'asta questi 15 calano un po' alla volta, fino a 10. Sotto i 5 diventa rosso.</p>
      </li>
      <li>
        <h3>Aggiudicato, si riparte</h3>
        <p>Aspetta che la regia apra la prossima chiamata. Poi chiama il capitano successivo.</p>
      </li>
    </ol>

    <h2>I tuoi Berlu</h2>
    <p>Ne hai 401 e puoi comprare fino a 10 giocatori: l'undicesimo della squadra sei tu. Devi tenerne 1 per ogni posto che resta vuoto, e il sito ti blocca se vai oltre. Accanto alla casella leggi sempre il tuo massimo.</p>
    <p class="guida__esempio">Ti mancano 3 giocatori e hai 20 Berlu: puoi offrire al massimo <strong>18</strong>.</p>
    <p>Puoi comprare chi vuoi, di qualsiasi fascia. In squadra i 3 con l'ELO più alto giocano in A, i 3 dopo in B, gli altri in C. Conti anche tu.</p>

    <h2>Chi chiama e quando</h2>
    <ol v-if="ordine.length" class="guida__ordine">
      <li v-for="s in ordine" :key="s.id">{{ s.capitano }}</li>
    </ol>
    <p>Finito il giro si torna indietro, dall'ultimo al primo, e così via. Chi è in fondo<template v-if="ultimo"> ({{ ultimo }})</template> chiama due volte di fila, poi succede a chi è in cima. Chi ha la squadra completa viene saltato.</p>

    <h2>Se qualcosa non va</h2>
    <dl class="guida__guai">
      <dt>Non vedo «Entra e fai offerte»</dt>
      <dd>L'asta non è ancora partita, oppure non hai fatto l'accesso. Se sei dentro con il Discord giusto e il tasto manca, scrivi agli admin.</dd>
      <dt>I tasti sono grigi</dt>
      <dd>Quelli della lista si accendono solo al tuo turno. Quelli dei rilanci solo mentre il tempo scorre, e fino al tuo massimo.</dd>
      <dt>L'offerta è stata rifiutata</dt>
      <dd>Qualcuno ha offerto un attimo prima. Guarda i numeri nuovi e riprova.</dd>
      <dt>La pagina è ferma o è caduta la linea</dt>
      <dd>Ricarica. Le puntate già fatte restano valide.</dd>
      <dt>Ho comprato per sbaglio</dt>
      <dd>Dillo subito agli admin. La regia può annullare un acquisto solo prima della chiamata seguente.</dd>
    </dl>
  </div>
</template>

<style scoped>
.guida { max-width: 44rem; line-height: 1.55; }
.guida h2 { margin: var(--space-2xl) 0 var(--space-md); font-size: var(--text-2xl); }
.guida p { margin: 0 0 var(--space-sm); color: var(--color-ink-2); }
.guida strong { font-weight: 600; }
/* il nome di un tasto del sito, scritto come lo si legge a schermo */
.tasto { padding: 1px 8px 2px; border-radius: var(--radius-card); background: var(--color-paper-3); color: var(--color-accent); font-weight: 600; font-size: 0.94em; white-space: nowrap; }
.guida__svelto { list-style: none; margin: 0 0 var(--space-xl); padding: 0; font-size: var(--text-lg); line-height: 1.4; }
.guida__svelto li { padding: var(--space-sm) 0; border-top: var(--rule-hair) solid var(--color-rule-2); color: var(--color-ink-2); }
.guida__svelto li:last-child { border-bottom: var(--rule-hair) solid var(--color-rule-2); }
.guida__svelto strong { display: block; }
.guida__lista { margin: 0; padding-left: 1.2em; display: grid; gap: var(--space-xs); color: var(--color-ink-2); }
.guida__passi { list-style: none; counter-reset: passo; margin: 0; padding: 0; display: grid; gap: var(--space-lg); }
.guida__passi li { counter-increment: passo; position: relative; padding-left: 3rem; }
.guida__passi li::before { content: counter(passo); position: absolute; left: 0; top: 0; width: 2rem; font-size: var(--text-3xl); line-height: 1; font-weight: 600; color: var(--color-accent); font-variant-numeric: tabular-nums; }
.guida__passi h3 { margin: 0 0 var(--space-2xs); font-size: var(--text-lg); font-weight: 600; line-height: 1.3; padding-top: 0.2rem; }
.guida__passi p:last-child { margin-bottom: 0; }
.guida__esempio { padding: var(--space-sm) var(--space-md); background: var(--color-paper-2); border-radius: var(--radius-card); }
.guida__ordine { margin: 0 0 var(--space-md); padding-left: 1.8em; columns: 2 12rem; }
.guida__ordine li { padding: 2px 0; break-inside: avoid; }
.guida__ordine li::marker { color: var(--color-muted); font-variant-numeric: tabular-nums; }
.guida__guai { margin: 0; }
.guida__guai dt { font-weight: 600; }
.guida__guai dd { margin: var(--space-2xs) 0 var(--space-md); color: var(--color-ink-2); }
</style>
