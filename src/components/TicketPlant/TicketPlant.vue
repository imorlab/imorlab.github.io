<template>
  <div class="text-left lg:grid lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-8">
    <!-- Maqueta: se queda fija mientras se leen los pasos (salvo en pantallas muy bajas, donde taparía el texto).
         Por debajo de lg el texto pasa por detrás, de ahí el fondo opaco y que vaya de borde a borde, sin esquinas redondeadas. -->
    <div class="z-10 top-16 lg:top-24 bg-primary lg:bg-transparent self-start lg:order-2 [@media(min-height:600px)]:sticky">
      <div class="relative overflow-hidden border-y lg:border-x lg:rounded-2xl border-accent/20 bg-support/10">
        <div
          ref="stageRef"
          class="relative w-full h-[250px] sm:h-[360px] lg:h-[min(65vh,520px)] cursor-grab active:cursor-grabbing"
          role="img"
          :aria-label="$t('ticketPlant.sceneLabel')"
        ></div>

        <p v-if="status !== 'ready'" class="absolute inset-0 flex items-center justify-center px-6 text-center text-gray-600 dark:text-gray-300">
          {{ $t(status === 'error' ? 'ticketPlant.error' : 'ticketPlant.loading') }}
        </p>

        <template v-if="status === 'ready'">
          <!-- Atajos con ratón a los pasos; con teclado y lector de pantalla se llega leyendo -->
          <button
            v-for="(key, i) in STATION_KEYS"
            :key="key"
            type="button"
            tabindex="-1"
            aria-hidden="true"
            class="absolute left-0 top-0 w-6 h-6 sm:w-8 sm:h-8 p-0 rounded-full border-2 border-highlight text-xs sm:text-sm font-bold flex items-center justify-center shadow-lg"
            :class="step === key ? 'bg-highlight text-white dark:text-gray-900' : 'bg-primary text-gray-800 dark:text-white'"
            :style="pinStyle(key)"
            @click="goToStation(key)"
          >
            {{ i + 1 }}
          </button>
          <span
            class="absolute left-0 top-0 px-2 py-0.5 rounded bg-primary/90 text-xs font-semibold text-gray-700 dark:text-gray-200 pointer-events-none"
            :style="pinStyle('bank')"
          >{{ $t('ticketPlant.bank') }}</span>
          <span
            v-if="blockedOrder"
            class="absolute left-0 top-0 px-3 py-1.5 rounded-lg bg-highlight text-white dark:text-gray-900 -mt-16 sm:mt-0 text-xs sm:text-sm font-bold whitespace-nowrap shadow-lg pointer-events-none"
            :style="pinStyle('reader')"
          >{{ $t('ticketPlant.alreadyProcessed', { id: blockedOrder }) }}</span>
          <span
            class="absolute left-16 bottom-5 px-2 py-1 rounded bg-primary/80 text-xs text-gray-600 dark:text-gray-300 pointer-events-none transition-opacity duration-500"
            :class="dragged ? 'opacity-0' : 'opacity-100'"
            aria-hidden="true"
          >{{ $t('ticketPlant.dragHint') }}</span>
          <button
            type="button"
            class="absolute left-3 bottom-3 w-10 h-10 p-0 rounded-full bg-primary/90 border border-accent text-accent flex items-center justify-center"
            :aria-label="$t(playing ? 'ticketPlant.pause' : 'ticketPlant.play')"
            :title="$t(playing ? 'ticketPlant.pause' : 'ticketPlant.play')"
            @click="togglePlaying"
          >
            <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path :d="playing ? 'M7 5h3v14H7zM14 5h3v14h-3z' : 'M8 5v14l11-7z'" />
            </svg>
          </button>
        </template>
      </div>
    </div>

    <!-- Pasos: el que cruza la línea de lectura mueve la cámara -->
    <ol class="list-none p-0 mx-5 md:mx-8 lg:mx-0 lg:order-1">
      <li
        v-for="key in STEP_KEYS"
        :key="key"
        :ref="(el) => (stepRefs[key] = el)"
        :data-step="key"
        class="min-h-[19rem] lg:min-h-[60vh] py-8 pl-5 border-l-4 flex flex-col justify-center transition-colors duration-500 scroll-mt-[20rem] sm:scroll-mt-[28rem] lg:scroll-mt-[20vh]"
        :class="step === key ? 'border-highlight' : 'border-accent/20'"
      >
        <p class="text-sm font-semibold text-highlight">{{ $t(`ticketPlant.steps.${key}.kicker`) }}</p>
        <h3 class="mt-1 text-xl font-bold text-gray-800 dark:text-white">{{ $t(`ticketPlant.steps.${key}.title`) }}</h3>
        <p class="mt-3 sm:text-lg text-gray-600 dark:text-gray-300">{{ $t(`ticketPlant.steps.${key}.text`) }}</p>

        <template v-if="key === 'fault'">
          <button
            type="button"
            class="mt-5 self-start px-5 py-3 rounded-lg bg-highlight text-white dark:text-gray-900 font-bold disabled:opacity-60 disabled:cursor-not-allowed"
            :disabled="status !== 'ready' || !playing || duplicatePending"
            @click="repeatFault"
          >
            {{ $t(duplicatePending ? 'ticketPlant.duplicatePending' : 'ticketPlant.duplicate') }}
          </button>
          <p class="mt-4 min-h-[6rem] text-gray-700 dark:text-gray-200" aria-live="polite">{{ $t(`ticketPlant.messages.${message.key}`, { id: message.id }) }}</p>
        </template>

        <dl v-if="key === 'result'" class="mt-5 grid grid-cols-2 gap-3">
          <div v-for="stat in STAT_KEYS" :key="stat" class="rounded-xl bg-support/10 border border-accent/10 px-4 py-3">
            <dt class="text-xs text-gray-600 dark:text-gray-300">{{ $t(`ticketPlant.stats.${stat}`) }}</dt>
            <dd class="text-2xl font-bold tabular-nums" :class="stat === 'blocked' ? 'text-highlight' : 'text-accent'">{{ counters[stat] }}</dd>
          </div>
        </dl>
      </li>
    </ol>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { track } from '../../utils/analytics'
import { createSimulation } from './simulation'

// Encuadre de cada paso (null = planta entera)
const STEP_VIEWS = { plant: null, checkout: 'checkout', payment: 'payment', issue: 'issue', fault: 'reader', result: null }
const STEP_KEYS = Object.keys(STEP_VIEWS)
const STATION_KEYS = ['checkout', 'payment', 'issue']
const STAT_KEYS = ['orders', 'paid', 'issued', 'blocked']

const stageRef = ref(null)
const status = ref('loading')
const playing = ref(false)
const step = ref('plant')
const blockedOrder = ref(null)
const duplicatePending = ref(false)
const dragged = ref(false)
// Clave y no texto: así el mensaje cambia con el idioma.
const message = ref({ key: 'idle', id: null })
const counters = reactive({ orders: 0, paid: 0, issued: 0, blocked: 0 })
const pins = reactive({})

const pinStyle = (key) => ({
  transform: `translate(${pins[key]?.x ?? -999}px, ${pins[key]?.y ?? -999}px) translate(-50%, -50%)`
})

let simulation
let scene
let blockedTimer
let faultShown = false
let tourCompleted = false
let reducedMotion = false
let unmounted = false
let observer
let stepObserver
const stepRefs = {}

const onEvent = (type, { id }) => {
  Object.assign(counters, simulation.counters)
  duplicatePending.value = simulation.duplicatePending
  // Solo se narra la avería: anunciar cada pedido saturaría a quien usa lector de pantalla.
  if (type === 'duplicate_sent') {
    message.value = { key: 'duplicateSent', id }
    // Si ya se ha pasado a otro paso, la cámara se queda con el texto que se está leyendo.
    if (step.value === 'fault') scene?.focus('reader')
  } else if (type === 'duplicate_blocked') {
    message.value = { key: 'duplicateBlocked', id }
    blockedOrder.value = id
    clearTimeout(blockedTimer)
    blockedTimer = setTimeout(() => (blockedOrder.value = null), 2600)
  }
}

const trackAction = (action) => track('demo_interaction', { demo: 'ticket_plant', action })

const setPlaying = (value) => {
  playing.value = value
  scene?.setPlaying(value)
}
const togglePlaying = () => {
  setPlaying(!playing.value)
  trackAction(playing.value ? 'play' : 'pause')
}

const triggerFault = () => {
  faultShown = true
  simulation.duplicateNotification()
  duplicatePending.value = simulation.duplicatePending
}
const repeatFault = () => {
  trackAction('duplicate')
  triggerFault()
}

const showStep = () => {
  if (status.value !== 'ready') return
  scene.focus(STEP_VIEWS[step.value])
  // La avería se enseña sola la primera vez; después, con el botón.
  if (step.value === 'fault' && !faultShown && playing.value) triggerFault()
}

const enterStep = (key) => {
  if (key === step.value) return
  step.value = key
  showStep()
  if (key === 'result' && !tourCompleted) {
    tourCompleted = true
    trackAction('tour_complete')
  }
}

const goToStation = (key) => {
  trackAction(`station_${key}`)
  stepRefs[key].scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
}

const start = async () => {
  simulation = createSimulation(onEvent)
  // Arranca con la planta ya en funcionamiento, no con la cinta vacía.
  for (let i = 0; i < 80; i++) simulation.update(0.2)

  try {
    const { createScene } = await import('./scene')
    if (unmounted) return
    reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    scene = createScene(stageRef.value, simulation, {
      reducedMotion,
      onProject: (positions) => Object.assign(pins, positions),
      onDrag: () => (dragged.value = true)
    })
    status.value = 'ready'
    // Arranca siempre en marcha. Con movimiento reducido la cámara cambia de plano sin volar, y hay botón de pausa.
    setPlaying(true)
    showStep()
  } catch (error) {
    console.error('No se pudo iniciar la maqueta 3D', error)
    status.value = 'error'
  }
}

onMounted(() => {
  // three.js pesa: solo se descarga cuando la maqueta está a punto de verse.
  observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      start()
    },
    { rootMargin: '200px' }
  )
  observer.observe(stageRef.value)

  // Línea de lectura al 60 % de la altura: en móvil queda por debajo de la maqueta fija.
  stepObserver = new IntersectionObserver(
    (entries) => {
      const current = entries.find((entry) => entry.isIntersecting)
      if (current) enterStep(current.target.dataset.step)
    },
    { rootMargin: '-60% 0px -40% 0px' }
  )
  STEP_KEYS.forEach((key) => stepObserver.observe(stepRefs[key]))
})

onBeforeUnmount(() => {
  unmounted = true
  observer?.disconnect()
  stepObserver?.disconnect()
  clearTimeout(blockedTimer)
  scene?.dispose()
})
</script>
