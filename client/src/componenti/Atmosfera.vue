<script setup>
// L'atmosfera del sito (09/12/2026, richiesta di Pietro: «più immersivo»), montata una volta in App.vue:
// - al cambio pagina: fruscio di pergamena con una nota della sezione e uno stendardo d'oro che corre sotto la barra;
// - un «tok» di legno sui bottoni;
// - un ambiente sonoro leggero per sezione (fuoco, vento, brusio), solo con l'audio acceso e dopo il primo gesto;
// - braci che salgono piano dal fondo della pagina, dietro al contenuto.
// Con «riduci movimento» niente stendardo né braci; i suoni seguono muto, volume e l'interruttore «Suoni d'ambiente».
import { ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  audioAttivo, audioAbilitato, audioSbloccato, ambienteAttivo, volumeAudio,
  suonoPagina, suonoClic, impostaAmbienteSonoro, ambientePerPercorso,
} from '../suoni.js'

const route = useRoute()
const router = useRouter()
const riduciMovimento = window.matchMedia('(prefers-reduced-motion: reduce)')

// ---------- stendardo al cambio pagina ----------
const giroStendardo = ref(0)
const altoStendardo = ref(0)
// il primo cambio di route è l'arrivo sul sito (anche diretto su /classifica): niente suono né stendardo
let pronto = false
router.isReady().then(() => { pronto = true })

watch(
  () => route.path,
  async (percorso) => {
    if (!pronto) return
    suonoPagina(percorso)
    if (riduciMovimento.matches) return
    await nextTick()
    altoStendardo.value = Math.max(0, document.querySelector('.barra')?.getBoundingClientRect().bottom ?? 0)
    giroStendardo.value++
  },
)

// ---------- ambiente sonoro ----------
watch(
  [() => route.path, audioAttivo, audioAbilitato, audioSbloccato, ambienteAttivo, volumeAudio],
  ([percorso, attivo, abilitato, sbloccato, ambiente]) => {
    impostaAmbienteSonoro(attivo && abilitato && sbloccato && ambiente ? ambientePerPercorso(percorso) : null)
  },
  { immediate: true },
)

// ---------- tok sui bottoni (i link fanno già il suono di pagina) ----------
function alPremere(e) {
  if (e.button !== undefined && e.button !== 0) return
  const el = e.target?.closest?.('button, [role="button"], summary, input[type="checkbox"], select')
  if (!el || el.closest('.audio-ctl') || el.disabled || el.getAttribute('aria-disabled') === 'true') return
  suonoClic()
}

// ---------- braci ----------
const tela = ref(null)
let raf = 0
let braci = []
let ultimo = 0

function nuovaBrace(w, h, sparsa) {
  return {
    x: Math.random() * w,
    y: sparsa ? h * (0.35 + Math.random() * 0.65) : h + 4,
    r: 0.6 + Math.random() * 1.5,
    vy: 9 + Math.random() * 16, // px al secondo: lente
    oscilla: Math.random() * Math.PI * 2,
    vita: 0,
    durata: 6 + Math.random() * 7,
  }
}

function disegna(t) {
  raf = requestAnimationFrame(disegna)
  const c = tela.value
  if (!c || document.hidden) { ultimo = t; return }
  const dt = Math.min(0.05, (t - (ultimo || t)) / 1000)
  ultimo = t
  const ctx = c.getContext('2d')
  const w = c.clientWidth
  const h = c.clientHeight
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr)
    c.height = Math.round(h * dpr)
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  const quante = Math.round(Math.min(26, Math.max(10, w / 60)))
  if (braci.length < quante && Math.random() < dt * 2.5) braci.push(nuovaBrace(w, h, false))
  const chiaro = document.documentElement.dataset.tema === 'chiaro'
  ctx.globalCompositeOperation = chiaro ? 'source-over' : 'lighter'
  braci = braci.filter((b) => {
    b.vita += dt
    b.y -= b.vy * dt
    b.oscilla += dt * 1.3
    const x = b.x + Math.sin(b.oscilla) * 6
    const p = b.vita / b.durata
    if (p >= 1 || b.y < -6) return false
    // nasce, brilla, si spegne; tremola un poco come una brace vera
    const luce = Math.sin(Math.PI * p) * (0.75 + 0.25 * Math.sin(b.vita * 9 + b.x))
    const alfa = (chiaro ? 0.32 : 0.55) * luce
    const g = ctx.createRadialGradient(x, b.y, 0, x, b.y, b.r * 4)
    g.addColorStop(0, `oklch(${chiaro ? '70% 0.17 50' : '88% 0.13 80'} / ${alfa})`)
    g.addColorStop(0.35, `oklch(${chiaro ? '62% 0.18 42' : '72% 0.18 52'} / ${alfa * 0.6})`)
    g.addColorStop(1, 'oklch(60% 0.18 40 / 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, b.y, b.r * 4, 0, Math.PI * 2)
    ctx.fill()
    return true
  })
}

function avviaBraci() {
  cancelAnimationFrame(raf)
  if (riduciMovimento.matches) return
  // si parte con qualche brace già a mezz'aria, poi ne nascono di nuove dal fondo
  const h = window.innerHeight * 0.45
  braci = Array.from({ length: 10 }, () => {
    const b = nuovaBrace(window.innerWidth, h, true)
    b.vita = Math.random() * b.durata * 0.5
    return b
  })
  ultimo = 0
  raf = requestAnimationFrame(disegna)
}

onMounted(() => {
  window.addEventListener('pointerdown', alPremere, { passive: true, capture: true })
  avviaBraci()
  riduciMovimento.addEventListener?.('change', avviaBraci)
})
onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', alPremere, { capture: true })
  riduciMovimento.removeEventListener?.('change', avviaBraci)
  cancelAnimationFrame(raf)
  impostaAmbienteSonoro(null)
})
</script>

<template>
  <canvas v-show="!riduciMovimento.matches" ref="tela" class="braci" aria-hidden="true" />
  <div v-if="giroStendardo" :key="giroStendardo" class="stendardo" :style="{ top: altoStendardo + 'px' }" aria-hidden="true" />
</template>

<style scoped>
/* braci: dietro a tutto il contenuto (z-index negativo sotto lo sfondo dei blocchi), non prendono i clic */
.braci {
  position: fixed; left: 0; right: 0; bottom: 0; width: 100%; height: 45vh;
  z-index: -1; pointer-events: none;
  mask-image: linear-gradient(to top, black 40%, transparent);
}
/* stendardo: una riga d'oro che corre sotto la barra e si spegne */
.stendardo {
  position: fixed; left: 0; right: 0; height: 2px; z-index: var(--z-sticky-nav);
  pointer-events: none; transform-origin: 0 50%;
  background: linear-gradient(90deg, transparent, var(--color-fuoco) 30%, var(--color-fuoco-chiaro) 92%, white);
  box-shadow: 0 0 10px color-mix(in oklab, var(--color-fuoco) 60%, transparent);
  animation: stendardo-corre var(--dur-long) var(--ease-out) both, stendardo-spegne 380ms var(--ease-in) 420ms both;
}
@keyframes stendardo-corre { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@keyframes stendardo-spegne { to { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .stendardo, .braci { display: none; } }
</style>
