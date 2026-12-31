<template>
  <canvas ref="canvasRef" class="fixed inset-0 z-40 w-full h-full pointer-events-none" :class="{ invisible: !active }" aria-hidden="true"></canvas>
</template>

<script setup>
// Telón de puntos para cambiar de página: la misma trama del fondo crece desde un punto hasta cubrir
// la vista, la ruta cambia detrás y los puntos se encogen desde ese mismo punto.
import { nextTick, onBeforeUnmount, ref } from 'vue'

const REVEAL = 1100 // ms
const SETTLE = 50 // ms con todo tapado para que la página nueva termine de montarse
const SPREAD = 1.2 // anchura de la onda, sobre la distancia a la esquina más lejana
const LEAD = 0.12 // ventaja de los puntos cálidos sobre los del color de la página
const WARMTH = 0.4 // opacidad de los puntos cálidos: un reflejo, no un fogonazo

const canvasRef = ref(null)
const active = ref(false)
const covered = ref(false)

let frame = 0
let timers = []
let release // deja de esperar a la página nueva

const clamp = (n) => Math.min(1, Math.max(0, n))
const ease = (n) => n * n * (3 - 2 * n)
const after = (ms, fn) => timers.push(setTimeout(fn, ms))

function prepare(x, y) {
  const canvas = canvasRef.value
  const ctx = canvas.getContext('2d')
  const w = window.innerWidth
  const h = window.innerHeight
  const scale = Math.min(window.devicePixelRatio, 1.5)
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  ctx.scale(scale, scale)

  const cell = Math.min(40, Math.max(22, Math.max(w, h) / 44))
  const reach = Math.hypot(Math.max(x, w - x), Math.max(y, h - y))
  const dots = []
  for (let row = 0; row * cell < h + cell; row++) {
    // Filas alternas desplazadas, como en el fondo
    for (let cx = (row % 2) * cell * 0.5; cx < w + cell; cx += cell) {
      dots.push([cx, row * cell, Math.hypot(cx - x, row * cell - y) / reach])
    }
  }
  const styles = getComputedStyle(document.documentElement)
  const color = (name) => `hsl(${styles.getPropertyValue(`--color-${name}`)})`
  const layer = (name, wave, opening) => {
    ctx.fillStyle = color(name)
    ctx.beginPath()
    for (const [cx, cy, away] of dots) {
      const k = ease(clamp((wave - away) / SPREAD))
      const radius = cell * 0.75 * (opening ? 1 - k : k)
      if (radius < 0.3) continue
      ctx.moveTo(cx + radius, cy)
      ctx.arc(cx, cy, radius, 0, Math.PI * 2)
    }
    ctx.fill()
  }
  return (progress, opening) => {
    // Se cierra acelerando y se abre frenando: sin pausa en medio, es un solo movimiento
    const k = opening ? 1 - (1 - progress) ** 1.8 : progress ** 1.5
    ctx.clearRect(0, 0, w, h)
    // Velo que acompaña a los puntos: lo de detrás se apaga en vez de cortarse
    ctx.globalAlpha = ease(opening ? 1 - k : k)
    ctx.fillStyle = color('primary')
    ctx.fillRect(0, 0, w, h)
    const wave = k * (1 + SPREAD + LEAD)
    ctx.globalAlpha = WARMTH
    layer('highlight', opening ? wave - LEAD : wave, opening)
    ctx.globalAlpha = 1
    layer('primary', opening ? wave : wave - LEAD, opening)
  }
}

function animate(duration, step, done) {
  cancelAnimationFrame(frame)
  const start = performance.now()
  const tick = (now) => {
    const k = clamp((now - start) / duration)
    step(k)
    if (k < 1) frame = requestAnimationFrame(tick)
    else done?.()
  }
  frame = requestAnimationFrame(tick)
}

function stop() {
  cancelAnimationFrame(frame)
  timers.forEach(clearTimeout)
  timers = []
  release?.()
  active.value = covered.value = false
}

/**
 * Cubre la vista desde (x, y), llama a `go` con todo tapado y descubre la página nueva.
 * Devuelve una función que lo cancela si aún no se ha llegado a `go`.
 */
function pass({ x, y, delay = 0, duration }, go) {
  stop()
  const draw = prepare(x, y)
  after(delay, () => {
    active.value = true
    animate(duration, (k) => draw(k, false))
  })
  // Temporizador propio: si el navegador frena los fotogramas, se navega igual.
  after(delay + duration, async () => {
    cancelAnimationFrame(frame)
    draw(1, false)
    covered.value = true
    await nextTick() // App quita la espera de su transición antes de cambiar de ruta
    const entered = new Promise((resolve) => {
      release = () => {
        window.removeEventListener('page-enter', release)
        release = null
        resolve()
      }
      window.addEventListener('page-enter', release)
      after(1500, () => release?.()) // nunca se queda cerrado
    })
    go()
    await entered
    if (!covered.value) return
    after(SETTLE, () => animate(REVEAL, (k) => draw(k, true), stop))
  })
  return () => !covered.value && stop()
}

onBeforeUnmount(stop)
defineExpose({ pass, covered })
</script>
