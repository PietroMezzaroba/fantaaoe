<script setup>
// Tabellone a eliminazione diretta della fase finale: quarti, semifinali e finale, ogni vincente passa a destra.
// Formato e abbinamenti sono quelli del 2025 (anche allora nove squadre): 1ª e 2ª scelgono tra 7ª e 8ª, 3ª e 4ª tra 5ª e 6ª.
const TURNI = [
  { nome: 'Quarti', incontri: [['1ª', '7ª o 8ª'], ['4ª', '5ª o 6ª'], ['3ª', '5ª o 6ª'], ['2ª', '7ª o 8ª']] },
  { nome: 'Semifinali', incontri: [['Vince Q1', 'Vince Q2'], ['Vince Q3', 'Vince Q4']] },
  { nome: 'Finale', incontri: [['Vince S1', 'Vince S2']] },
]
const sigla = (t, i) => (t === 2 ? 'Finale' : `${'QS'[t]}${i + 1}`)
</script>

<template>
  <div class="tab">
    <section v-for="(t, k) in TURNI" :key="t.nome" class="tab__turno" :aria-label="t.nome">
      <h3>{{ t.nome }}</h3>
      <ol>
        <li v-for="(inc, i) in t.incontri" :key="i">
          <div class="tab__incontro" :class="{ 'tab__incontro--finale': k === 2 }">
            <small v-if="k < 2" class="muto">{{ sigla(k, i) }}</small>
            <span>{{ inc[0] }}</span>
            <span>{{ inc[1] }}</span>
          </div>
        </li>
      </ol>
    </section>
  </div>
</template>

<style scoped>
.tab { --passo: clamp(16px, 4vw, 56px); display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--passo); max-width: 60rem; }
.tab__turno { display: grid; grid-template-rows: auto 1fr; }
.tab h3 { margin: 0 0 var(--space-xs); font-size: var(--text-md); }
.tab ol { list-style: none; margin: 0; padding: 0; display: grid; grid-auto-rows: 1fr; }
.tab li { position: relative; display: grid; align-items: center; padding-block: var(--space-xs); }
.tab__incontro { background: var(--color-paper-2); border: var(--rule-hair) solid var(--color-rule-2); border-radius: var(--radius-card); font-size: var(--text-sm); }
.tab__incontro--finale { border-color: var(--color-accent); }
.tab__incontro > * { display: block; padding: var(--space-2xs) var(--space-xs); overflow-wrap: anywhere; }
.tab__incontro small { padding-bottom: 0; }
.tab__incontro span + span { border-top: var(--rule-hair) solid var(--color-rule-2); }
/* i rami: dal centro di ogni incontro a metà spazio, poi su o giù fino all'incontro del turno dopo */
.tab__turno:not(:last-child) li::after {
  content: ""; position: absolute; left: 100%; width: calc(var(--passo) / 2); height: 50%;
  border: 0 solid var(--color-accent); border-right-width: 2px;
}
.tab__turno:not(:last-child) li:nth-child(odd)::after { top: 50%; border-top-width: 2px; }
.tab__turno:not(:last-child) li:nth-child(even)::after { bottom: 50%; border-bottom-width: 2px; }
.tab__turno:not(:first-child) li::before {
  content: ""; position: absolute; right: 100%; top: calc(50% - 1px); width: calc(var(--passo) / 2); height: 2px; background: var(--color-accent);
}
</style>
