// Motore audio Web Audio API di FantaAge:
// - suonoIngresso(): fiamma/fuoco + accordo medievale di quinta aperta (Re-La-Re)
// - suonoRilancio(): tintinnio moneta Berlu
// - suonoTick(): battito ultimi 5 secondi
// - suonoAggiudicato(): martelletto + accordo finale
import { ref } from 'vue'

// Impostazione del profilo (utenti_info.audio_attivo, pagina /profilo): se è spenta il controllo audio non compare
// e non parte nessun suono. Predefinito acceso; il valore vero arriva dal server dopo il login (applicaAudioUtente).
export const audioAbilitato = ref(true)
// Dal profilo: chiede al controllo audio di partire subito appena compare (l'utente ha appena cliccato)
export const avvioRichiesto = ref(false)

// Muto col pulsante in alto (resta nel browser): attivo a meno che l'utente non l'abbia spento
const mutoNelBrowser = () => localStorage.getItem('fantaage_muto') === '1'
export const audioAttivo = ref(!mutoNelBrowser())
export const volumeAudio = ref(Number(localStorage.getItem('fantaage_vol_v3') ?? 22))

// Allinea l'audio alla preferenza salvata dell'utente, senza far partire niente.
export function applicaAudioUtente(abilitato) {
  audioAbilitato.value = abilitato
  audioAttivo.value = abilitato && !mutoNelBrowser()
}

// Cambio fatto dall'utente col suo switch: se lo accende la musica parte subito.
export function impostaAudioAbilitato(acceso) {
  audioAbilitato.value = acceso
  audioAttivo.value = acceso
  if (acceso) {
    localStorage.removeItem('fantaage_muto')
    avvioRichiesto.value = true
  }
}

let ctx = null
// true quando il contesto audio è sbloccato: l'ambiente sonoro parte solo allora
export const audioSbloccato = ref(false)

function ottieniCtx() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return null
    ctx = new AudioCtx()
    // l'ambiente sonoro aspetta che il browser sblocchi l'audio (primo gesto dell'utente)
    ctx.onstatechange = () => { audioSbloccato.value = ctx.state === 'running' }
    audioSbloccato.value = ctx.state === 'running'
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

export async function tentaSbloccoAudio() {
  const c = ottieniCtx()
  if (!c) return false
  if (c.state === 'suspended') {
    try { await c.resume() } catch {}
  }
  return c.state === 'running'
}

function scalaGain() {
  return Math.max(0.02, Math.min(1, volumeAudio.value / 100))
}

// Effetto fuoco/fiamma + accordo medievale di benvenuto (bello pieno e presente)
export function suonoIngresso() {
  const c = ottieniCtx()
  if (!c) return
  const now = c.currentTime
  // Il suono di benvenuto si sente bene (almeno ~0.75 anche se il sottofondo OST è basso al 10%)
  const vol = volumeAudio.value <= 0 ? 0 : Math.max(0.75, scalaGain())

  // 1) Fiamma (rumore caldo filtrato con sweep passa-banda + crepitii)
  const durFuoco = 1.5
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * durFuoco), c.sampleRate)
  const data = buf.getChannelData(0)
  let ultimo = 0
  for (let i = 0; i < data.length; i++) {
    const bianco = Math.random() * 2 - 1
    ultimo = (ultimo + 0.09 * bianco) / 1.09
    const scintilla = Math.random() > 0.995 ? (Math.random() * 2 - 1) * 0.55 : 0
    data[i] = ultimo * 2.5 + scintilla
  }
  const src = c.createBufferSource()
  src.buffer = buf

  const filtro = c.createBiquadFilter()
  filtro.type = 'bandpass'
  filtro.frequency.setValueAtTime(200, now)
  filtro.frequency.exponentialRampToValueAtTime(850, now + 0.32)
  filtro.frequency.exponentialRampToValueAtTime(280, now + durFuoco)
  filtro.Q.value = 1.0

  const gFuoco = c.createGain()
  gFuoco.gain.setValueAtTime(0.001, now)
  gFuoco.gain.linearRampToValueAtTime(0.42 * vol, now + 0.16)
  gFuoco.gain.exponentialRampToValueAtTime(0.001, now + durFuoco)

  src.connect(filtro).connect(gFuoco).connect(c.destination)
  src.start(now)
  src.stop(now + durFuoco)

  // 2) Accordo medievale di benvenuto (D3, A3, D4, F#4) pieno e caldo
  const note = [146.83, 220.0, 293.66, 369.99]
  note.forEach((freq, idx) => {
    const t0 = now + 0.22 + idx * 0.075
    const osc = c.createOscillator()
    osc.type = idx === 0 ? 'sawtooth' : 'triangle'
    osc.frequency.setValueAtTime(freq, t0)

    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(1600, t0)
    lp.frequency.exponentialRampToValueAtTime(480, t0 + 1.6)

    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.linearRampToValueAtTime((idx === 0 ? 0.14 : 0.18) * vol, t0 + 0.05)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.65)

    osc.connect(lp).connect(g).connect(c.destination)
    osc.start(t0)
    osc.stop(t0 + 1.7)
  })
}

// Tintinnio Berlu al rilancio
export function suonoRilancio() {
  if (!audioAttivo.value) return
  const c = ottieniCtx()
  if (!c) return
  const now = c.currentTime
  const vol = scalaGain() * 0.18
  ;[880, 1318.5].forEach((freq, i) => {
    const osc = c.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, now + i * 0.055)
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, now + i * 0.055)
    g.gain.linearRampToValueAtTime(vol, now + i * 0.055 + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 0.22)
    osc.connect(g).connect(c.destination)
    osc.start(now + i * 0.055)
    osc.stop(now + i * 0.055 + 0.25)
  })
}

// Tick discreto ultimi 5 secondi
export function suonoTick() {
  if (!audioAttivo.value) return
  const c = ottieniCtx()
  if (!c) return
  const now = c.currentTime
  const osc = c.createOscillator()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(620, now)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, now)
  g.gain.linearRampToValueAtTime(scalaGain() * 0.12, now + 0.005)
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07)
  osc.connect(g).connect(c.destination)
  osc.start(now)
  osc.stop(now + 0.08)
}

// Colpo di martelletto + accordo finale all'aggiudicazione
export function suonoAggiudicato() {
  if (!audioAttivo.value) return
  const c = ottieniCtx()
  if (!c) return
  const now = c.currentTime
  const vol = scalaGain()

  // Martelletto (thump breve)
  const kick = c.createOscillator()
  kick.type = 'sine'
  kick.frequency.setValueAtTime(160, now)
  kick.frequency.exponentialRampToValueAtTime(48, now + 0.14)
  const gk = c.createGain()
  gk.gain.setValueAtTime(0.35 * vol, now)
  gk.gain.exponentialRampToValueAtTime(0.001, now + 0.16)
  kick.connect(gk).connect(c.destination)
  kick.start(now)
  kick.stop(now + 0.18)

  // Accordo D maggiore
  ;[293.66, 369.99, 440, 587.33].forEach((freq, idx) => {
    const t0 = now + 0.1 + idx * 0.04
    const osc = c.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq, t0)
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.linearRampToValueAtTime(0.11 * vol, t0 + 0.03)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9)
    osc.connect(g).connect(c.destination)
    osc.start(t0)
    osc.stop(t0 + 0.95)
  })
}

// Pietra del trabucco in volo (NuvolaElmo): un fischio che scende per tutta la durata del volo
export function suonoFischio(durata = 1.1) {
  if (!audioAttivo.value) return
  const c = ottieniCtx()
  if (!c) return
  const now = c.currentTime
  const osc = c.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(1500, now)
  osc.frequency.exponentialRampToValueAtTime(420, now + durata)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, now)
  g.gain.linearRampToValueAtTime(0.03 * scalaGain(), now + durata * 0.6)
  g.gain.exponentialRampToValueAtTime(0.0001, now + durata)
  osc.connect(g).connect(c.destination)
  osc.start(now)
  osc.stop(now + durata + 0.05)
}

// La pietra colpisce: un tonfo basso e un soffio di detriti (rumore filtrato)
export function suonoImpatto() {
  if (!audioAttivo.value) return
  const c = ottieniCtx()
  if (!c) return
  const now = c.currentTime
  const vol = scalaGain()
  const osc = c.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(95, now)
  osc.frequency.exponentialRampToValueAtTime(32, now + 0.45)
  const g = c.createGain()
  g.gain.setValueAtTime(0.5 * vol, now)
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.5)
  osc.connect(g).connect(c.destination)
  osc.start(now)
  osc.stop(now + 0.55)
  const n = Math.floor(c.sampleRate * 0.5)
  const buf = c.createBuffer(1, n, c.sampleRate)
  const dati = buf.getChannelData(0)
  for (let i = 0; i < n; i++) dati[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2)
  const rumore = c.createBufferSource()
  rumore.buffer = buf
  const filtro = c.createBiquadFilter()
  filtro.type = 'lowpass'
  filtro.frequency.setValueAtTime(1800, now)
  filtro.frequency.exponentialRampToValueAtTime(300, now + 0.45)
  const gr = c.createGain()
  gr.gain.setValueAtTime(0.18 * vol, now)
  rumore.connect(filtro).connect(gr).connect(c.destination)
  rumore.start(now)
}

// Colpo di spada sul paladino (PaladinoAoe): un clang metallico corto
export function suonoColpo() {
  if (!audioAttivo.value) return
  const c = ottieniCtx()
  if (!c) return
  const now = c.currentTime
  const vol = scalaGain()
  ;[1567, 2349, 3136].forEach((freq, i) => {
    const osc = c.createOscillator()
    osc.type = i ? 'triangle' : 'square'
    osc.frequency.setValueAtTime(freq, now)
    osc.frequency.exponentialRampToValueAtTime(freq * 0.92, now + 0.18)
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime((i ? 0.05 : 0.035) * vol, now + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22 + i * 0.05)
    osc.connect(g).connect(c.destination)
    osc.start(now)
    osc.stop(now + 0.32)
  })
}

// Il paladino cade: un tonfo basso che si spegne
export function suonoCaduta() {
  if (!audioAttivo.value) return
  const c = ottieniCtx()
  if (!c) return
  const now = c.currentTime
  const vol = scalaGain()
  const osc = c.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(120, now)
  osc.frequency.exponentialRampToValueAtTime(38, now + 0.5)
  const g = c.createGain()
  g.gain.setValueAtTime(0.4 * vol, now)
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.55)
  osc.connect(g).connect(c.destination)
  osc.start(now)
  osc.stop(now + 0.6)
}

let ultimoHover = 0
// Micro-tick tattile elegante al passaggio del mouse su bottoni e link
export function suonoHover() {
  if (!audioAttivo.value) return
  const t = performance.now()
  if (t - ultimoHover < 55) return
  ultimoHover = t
  const c = ottieniCtx()
  if (!c || c.state !== 'running') return
  const now = c.currentTime
  const vol = Math.max(0.06, scalaGain() * 0.28)

  const osc = c.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(520, now)
  osc.frequency.exponentialRampToValueAtTime(780, now + 0.032)

  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, now)
  g.gain.linearRampToValueAtTime(vol * 0.22, now + 0.006)
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04)

  osc.connect(g).connect(c.destination)
  osc.start(now)
  osc.stop(now + 0.045)
}

// ---------------------------------------------------------------------------------------------------------------
// Suoni dell'esperienza "immersiva" (09/12/2026): tutti generati qui, niente file. Molto bassi, seguono muto e volume,
// e partono solo dopo il primo gesto dell'utente (il browser tiene il contesto audio sospeso fino ad allora).

// Suoni d'ambiente (fuoco, vento, brusio): interruttore nel controllo audio, resta nel browser
export const ambienteAttivo = ref(localStorage.getItem('fantaage_ambiente') !== '0')
export function impostaAmbiente(acceso) {
  ambienteAttivo.value = acceso
  localStorage.setItem('fantaage_ambiente', acceso ? '1' : '0')
}

// volume degli effetti: segue il cursore ma non scende sotto una soglia udibile (la musica YouTube parte bassa, al 22 %)
function volEffetti() {
  return volumeAudio.value <= 0 ? 0 : Math.max(0.4, scalaGain())
}

function ctxPronto() {
  if (!audioAttivo.value) return null
  const c = ottieniCtx()
  if (!c) return null
  audioSbloccato.value = c.state === 'running'
  return c.state === 'running' ? c : null
}

// rumore bianco riusato (2 s): base di pergamena, legno, vento e fuoco
let bufRumore = null
function rumore(c) {
  if (bufRumore && bufRumore.sampleRate === c.sampleRate) return bufRumore
  bufRumore = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
  const d = bufRumore.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return bufRumore
}

// una nota breve e morbida (inviluppo veloce in salita, lungo in discesa)
function nota(c, { freq, tipo = 'sine', t0, dur, vol, filtro }) {
  const osc = c.createOscillator()
  osc.type = tipo
  osc.frequency.setValueAtTime(freq, t0)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.02, dur / 4))
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  let nodo = osc.connect(g)
  if (filtro) {
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = filtro
    nodo = g.connect(lp)
  }
  nodo.connect(c.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.05)
}

// fruscio di pergamena che si gira: rumore filtrato in alto, con un tremolio di carta
function pergamena(c, t0, vol) {
  const src = c.createBufferSource()
  src.buffer = rumore(c)
  const bp = c.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.setValueAtTime(2600, t0)
  bp.frequency.exponentialRampToValueAtTime(1500, t0 + 0.24)
  bp.Q.value = 0.8
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.linearRampToValueAtTime(vol, t0 + 0.04)
  g.gain.setValueAtTime(vol * 0.55, t0 + 0.09)
  g.gain.linearRampToValueAtTime(vol * 0.9, t0 + 0.13)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28)
  src.connect(bp).connect(g).connect(c.destination)
  src.start(t0, Math.random() * 1.5)
  src.stop(t0 + 0.3)
}

// Cambio pagina: pergamena + una piccola nota della sezione (moneta sull'asta, corno lontano in classifica,
// campanella sugli iscritti, liuto altrove)
export function suonoPagina(percorso = '/') {
  const c = ctxPronto()
  if (!c) return
  const now = c.currentTime + 0.01
  const vol = volEffetti()
  pergamena(c, now, 0.07 * vol)
  const t = now + 0.12
  if (percorso.startsWith('/asta')) {
    nota(c, { freq: 1568, t0: t, dur: 0.25, vol: 0.05 * vol })
    nota(c, { freq: 2093, t0: t + 0.06, dur: 0.3, vol: 0.045 * vol })
  } else if (/^\/(classifica|giocatore|gironi|partite|partita|storico)/.test(percorso)) {
    nota(c, { freq: 196, tipo: 'sawtooth', t0: t, dur: 0.7, vol: 0.04 * vol, filtro: 700 })
    nota(c, { freq: 293.66, tipo: 'sawtooth', t0: t + 0.18, dur: 0.8, vol: 0.035 * vol, filtro: 800 })
  } else if (percorso.startsWith('/iscritti')) {
    // campanella: parziali non armoniche che si spengono a velocità diverse
    ;[[1318.5, 1], [3165, 0.35], [4430, 0.18]].forEach(([f, k], i) => nota(c, { freq: f, t0: t, dur: 0.9 - i * 0.25, vol: 0.05 * vol * k }))
  } else {
    nota(c, { freq: 392, tipo: 'triangle', t0: t, dur: 0.45, vol: 0.05 * vol, filtro: 1800 })
    nota(c, { freq: 587.33, tipo: 'triangle', t0: t + 0.07, dur: 0.5, vol: 0.035 * vol, filtro: 1800 })
  }
}

// «tok» di legno sui bottoni: un colpo corto e sordo
let ultimoClic = 0
export function suonoClic() {
  const adesso = performance.now()
  if (adesso - ultimoClic < 60) return
  ultimoClic = adesso
  const c = ctxPronto()
  if (!c) return
  const now = c.currentTime
  const vol = volEffetti()
  const osc = c.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(240, now)
  osc.frequency.exponentialRampToValueAtTime(140, now + 0.05)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, now)
  g.gain.linearRampToValueAtTime(0.13 * vol, now + 0.004)
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07)
  osc.connect(g).connect(c.destination)
  osc.start(now)
  osc.stop(now + 0.08)
  const src = c.createBufferSource()
  src.buffer = rumore(c)
  const bp = c.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = 1800
  bp.Q.value = 3
  const gn = c.createGain()
  gn.gain.setValueAtTime(0.045 * vol, now)
  gn.gain.exponentialRampToValueAtTime(0.0001, now + 0.025)
  src.connect(bp).connect(gn).connect(c.destination)
  src.start(now, Math.random())
  src.stop(now + 0.03)
}

// Corno per una nuova iscrizione: due note (Re, La) con un leggero vibrato, calde e non squillanti
export function suonoCorno() {
  const c = ctxPronto()
  if (!c) return
  const now = c.currentTime + 0.02
  const vol = volEffetti()
  ;[[293.66, 0, 0.55], [440, 0.42, 1.1]].forEach(([f, dt, dur]) => {
    const t0 = now + dt
    const osc = c.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(f * 0.985, t0)
    osc.frequency.linearRampToValueAtTime(f, t0 + 0.08)
    const vib = c.createOscillator()
    vib.frequency.value = 5
    const vibG = c.createGain()
    vibG.gain.value = f * 0.006
    vib.connect(vibG).connect(osc.frequency)
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(500, t0)
    lp.frequency.linearRampToValueAtTime(1300, t0 + 0.12)
    lp.frequency.exponentialRampToValueAtTime(600, t0 + dur)
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.linearRampToValueAtTime(0.1 * vol, t0 + 0.1)
    g.gain.setValueAtTime(0.1 * vol, t0 + dur - 0.25)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    osc.connect(lp).connect(g).connect(c.destination)
    osc.start(t0); vib.start(t0)
    osc.stop(t0 + dur + 0.05); vib.stop(t0 + dur + 0.05)
  })
}

// ---------- ambiente sonoro per pagina: fuoco, vento, brusio ----------
// Un solo ambiente per volta, con dissolvenza incrociata di ~1,5 s al cambio. Volume molto sotto la musica.
let ambiente = null // { tipo, uscita (GainNode), ferma() }

function costruisciFuoco(c, uscita) {
  // brusio caldo di fondo + scoppiettii casuali
  const src = c.createBufferSource()
  src.buffer = rumore(c)
  src.loop = true
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 420
  const g = c.createGain()
  g.gain.value = 0.5
  src.connect(lp).connect(g).connect(uscita)
  src.start()
  let timer = null
  const scoppio = () => {
    const t = c.currentTime
    const s = c.createBufferSource()
    s.buffer = rumore(c)
    const bp = c.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1200 + Math.random() * 2500
    bp.Q.value = 2
    const gs = c.createGain()
    const forza = 0.25 + Math.random() * 0.6
    gs.gain.setValueAtTime(forza, t)
    gs.gain.exponentialRampToValueAtTime(0.0001, t + 0.015 + Math.random() * 0.03)
    s.connect(bp).connect(gs).connect(uscita)
    s.start(t, Math.random() * 1.8)
    s.stop(t + 0.06)
    timer = setTimeout(scoppio, 60 + Math.random() * (Math.random() < 0.2 ? 900 : 260))
  }
  scoppio()
  return () => { clearTimeout(timer); try { src.stop() } catch {} }
}

function costruisciVento(c, uscita) {
  // rumore che passa da un filtro passa-banda che si sposta lentamente: raffiche morbide
  const src = c.createBufferSource()
  src.buffer = rumore(c)
  src.loop = true
  const bp = c.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = 420
  bp.Q.value = 1.4
  const lfo = c.createOscillator()
  lfo.frequency.value = 0.07
  const lfoG = c.createGain()
  lfoG.gain.value = 240
  lfo.connect(lfoG).connect(bp.frequency)
  const raffica = c.createOscillator()
  raffica.frequency.value = 0.11
  const raffG = c.createGain()
  raffG.gain.value = 0.35
  const g = c.createGain()
  g.gain.value = 0.65
  raffica.connect(raffG).connect(g.gain)
  src.connect(bp).connect(g).connect(uscita)
  src.start(); lfo.start(); raffica.start()
  return () => { try { src.stop(); lfo.stop(); raffica.stop() } catch {} }
}

function costruisciBrusio(c, uscita) {
  // folla lontana: tre "voci" di rumore filtrato sulle formanti della voce, con sillabe a ritmo irregolare
  const fermi = []
  ;[[500, 0.9], [1100, 0.6], [2400, 0.25]].forEach(([f, k], i) => {
    const src = c.createBufferSource()
    src.buffer = rumore(c)
    src.loop = true
    const bp = c.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = f
    bp.Q.value = 5
    const g = c.createGain()
    g.gain.value = 0.0001
    src.connect(bp).connect(g).connect(uscita)
    src.start(c.currentTime, i * 0.5)
    let timer = null
    const sillaba = () => {
      const t = c.currentTime
      const durata = 0.12 + Math.random() * 0.25
      g.gain.cancelScheduledValues(t)
      g.gain.setTargetAtTime(k * (0.4 + Math.random() * 0.8), t, 0.04)
      g.gain.setTargetAtTime(k * 0.15, t + durata, 0.06)
      bp.frequency.setTargetAtTime(f * (0.8 + Math.random() * 0.45), t, 0.05)
      timer = setTimeout(sillaba, (durata + Math.random() * 0.2) * 1000)
    }
    sillaba()
    fermi.push(() => { clearTimeout(timer); try { src.stop() } catch {} })
  })
  return () => fermi.forEach((f) => f())
}

const COSTRUTTORI = { fuoco: costruisciFuoco, vento: costruisciVento, brusio: costruisciBrusio }
// livello di ogni ambiente rispetto al volume generale (il brusio a parità di gain si sente di più)
const LIVELLO = { fuoco: 0.1, vento: 0.075, brusio: 0.06 }

export function ambientePerPercorso(percorso = '/') {
  if (percorso.startsWith('/admin')) return null
  if (percorso.startsWith('/asta')) return 'brusio'
  if (/^\/(classifica|giocatore|gironi|partite|partita|storico|civilta|iscritti)/.test(percorso)) return 'vento'
  return 'fuoco'
}

function livelloAmbiente(tipo) {
  return LIVELLO[tipo] * volEffetti()
}

// tipo null = silenzio. Si può chiamare spesso: se l'ambiente è già quello giusto aggiusta solo il volume.
export function impostaAmbienteSonoro(tipo) {
  const c = tipo ? ctxPronto() : ctx
  if (ambiente && ambiente.tipo === tipo) {
    if (c) ambiente.uscita.gain.setTargetAtTime(livelloAmbiente(tipo), c.currentTime, 0.3)
    return
  }
  if (ambiente && ctx) {
    const vecchio = ambiente
    const t = ctx.currentTime
    vecchio.uscita.gain.cancelScheduledValues(t)
    vecchio.uscita.gain.setTargetAtTime(0.0001, t, 0.4)
    setTimeout(() => { vecchio.ferma(); try { vecchio.uscita.disconnect() } catch {} }, 2000)
  }
  ambiente = null
  if (!tipo || !c) return
  const uscita = c.createGain()
  uscita.gain.value = 0.0001
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = tipo === 'brusio' ? 1800 : 6000
  uscita.connect(lp).connect(c.destination)
  const ferma = COSTRUTTORI[tipo](c, uscita)
  uscita.gain.setTargetAtTime(livelloAmbiente(tipo), c.currentTime + 0.2, 0.6)
  ambiente = { tipo, uscita, ferma }
}
