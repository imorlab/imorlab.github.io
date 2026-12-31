<template>
  <div class="text-left md:px-8 lg:px-0">
    <!-- En móvil la maqueta va de borde a borde; el margen lo llevan los controles -->
    <div class="overflow-hidden border-y md:border-x md:rounded-t-2xl border-accent/20 bg-primary-dark dark:bg-primary">
      <div class="relative overflow-hidden">
        <div
          ref="stageRef"
          class="relative w-full h-[300px] sm:h-[400px] lg:h-[470px] cursor-grab active:cursor-grabbing"
          role="img"
          :aria-label="$t('dinnerShow.sceneLabel')"
        ></div>

        <p v-if="status !== 'ready'" class="absolute inset-0 flex items-center justify-center px-6 text-center text-gray-300">
          {{ $t(status === 'error' ? 'dinnerShow.error' : 'dinnerShow.loading') }}
        </p>

        <template v-else>
          <!-- Números de mesa, para relacionarlas con los botones de abajo -->
          <span
            v-for="table in room.tables"
            :key="table.number"
            aria-hidden="true"
            class="absolute left-0 top-0 w-5 h-5 sm:w-6 sm:h-6 rounded-full text-xs font-bold flex items-center justify-center pointer-events-none transition-colors duration-500"
            :class="table.group ? 'bg-highlight text-white dark:text-gray-900' : 'bg-gray-900/80 text-gray-200'"
            :style="pinStyle(table.number)"
          >{{ table.number }}</span>
          <span
            v-if="room.queue.length"
            aria-hidden="true"
            class="absolute left-0 top-0 px-2 py-0.5 rounded bg-gray-900/90 text-gray-100 text-xs font-semibold whitespace-nowrap pointer-events-none"
            :style="pinStyle('queue')"
          >{{ $t('dinnerShow.queueTag', { count: room.queue.length, limit: QUEUE_LIMIT }) }}</span>
          <span
            class="absolute left-3 top-3 px-2 py-1 rounded bg-gray-900/70 text-xs text-gray-200 pointer-events-none transition-opacity duration-500"
            :class="dragged ? 'opacity-0' : 'opacity-100'"
            aria-hidden="true"
          >{{ $t('dinnerShow.dragHint') }}</span>
          <button type="button" :class="[ICON_CLASS, 'left-3']" :aria-label="$t(playing ? 'dinnerShow.pause' : 'dinnerShow.play')" :title="$t(playing ? 'dinnerShow.pause' : 'dinnerShow.play')" @click="togglePlaying">
            <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path :d="playing ? 'M7 5h3v14H7zM14 5h3v14h-3z' : 'M8 5v14l11-7z'" />
            </svg>
          </button>
        </template>
        <button type="button" :class="[ICON_CLASS, 'left-[3.75rem]']" :aria-label="$t('dinnerShow.reset')" :title="$t('dinnerShow.reset')" @click="reset">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 5v5h5M4.6 15a8 8 0 1 0 .9-7.6L4 10" />
          </svg>
        </button>
      </div>
    </div>

    <!-- Mostrador de reservas: funciona aunque la maqueta 3D no cargue -->
    <div class="px-5 md:px-6 py-4 lg:py-5 md:rounded-b-2xl md:border md:border-t-0 border-accent/20 bg-support/10 grid gap-4 lg:gap-8 lg:grid-cols-[minmax(0,17.5rem)_minmax(0,1fr)_minmax(0,18rem)]">
      <form class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 items-center content-start" @submit.prevent="onBook">
        <div class="col-span-2 flex items-center gap-3">
          <label for="dinner-show-size" class="text-sm font-semibold text-gray-800 dark:text-white">{{ $t('dinnerShow.people') }}</label>
          <input
            id="dinner-show-size"
            v-model.number="size"
            type="range"
            :min="MIN_SIZE"
            :max="MAX_SIZE"
            step="1"
            class="flex-1 w-0 min-w-0 h-8 accent-accent cursor-pointer rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-highlight"
            aria-describedby="dinner-show-deposit"
          />
          <output for="dinner-show-size" class="w-8 text-right text-2xl font-bold tabular-nums text-gray-800 dark:text-white">{{ size }}</output>
        </div>
        <p id="dinner-show-deposit" class="text-sm leading-tight text-gray-600 dark:text-gray-300">
          <template v-if="deposit">{{ $t('dinnerShow.deposit') }} <strong class="block text-base text-highlight whitespace-nowrap">{{ $t('dinnerShow.depositSum', { size, total: deposit }) }}</strong></template>
          <template v-else>{{ $t('dinnerShow.noDeposit') }} <span class="block">{{ $t('dinnerShow.noDepositNote') }}</span></template>
        </p>
        <button type="submit" class="px-5 py-3 rounded-lg bg-highlight text-white dark:text-gray-900 font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight">
          {{ $t('dinnerShow.book') }}
        </button>
      </form>

      <div role="group" aria-labelledby="dinner-show-tables">
        <p id="dinner-show-tables" class="text-sm font-semibold text-gray-800 dark:text-white mb-2">{{ $t('dinnerShow.cancelHint') }}</p>
        <div class="grid grid-cols-7 gap-1 sm:gap-2">
          <!-- aria-disabled y no disabled: al quedar libre la mesa, el botón no pierde el foco -->
          <button
            v-for="table in room.tables"
            :key="table.number"
            type="button"
            class="px-0 py-1.5 rounded-lg border text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
            :class="table.group ? 'border-highlight bg-highlight/10 hover:bg-highlight/25' : 'border-dashed border-accent/40 bg-transparent cursor-default'"
            :aria-disabled="!table.group"
            :aria-label="$t(table.group ? 'dinnerShow.tableTaken' : 'dinnerShow.tableFree', { table: table.number, size: table.group?.size, seats: table.seats })"
            @click="onCancel(table.number)"
          >
            <span class="block text-base font-bold leading-tight text-gray-800 dark:text-white">{{ table.number }}</span>
            <span class="block text-xs tabular-nums text-gray-600 dark:text-gray-300">{{ table.group?.size ?? 0 }}/{{ table.seats }}</span>
          </button>
        </div>
      </div>

      <div class="min-h-[7.75rem] pl-3 border-l-4 border-accent">
        <p class="text-xs font-semibold text-accent mb-1">{{ $t('dinnerShow.server') }}</p>
        <div aria-live="polite">
          <p :key="log.id" class="text-sm text-gray-700 dark:text-gray-200">{{ $t(`dinnerShow.log.${log.type}`, log) }}</p>
        </div>
        <button
          v-if="unconfirmed"
          type="button"
          class="mt-2 px-3 py-1.5 rounded-lg border border-accent bg-transparent text-accent text-sm font-semibold hover:bg-accent/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
          @click="onAttend"
        >{{ $t('dinnerShow.attend', { table: unconfirmed.number }) }}</button>
        <button
          v-if="unconfirmed?.group.mustConfirm"
          type="button"
          class="mt-2 mr-2 px-3 py-1.5 rounded-lg border border-highlight bg-transparent text-highlight text-sm font-semibold hover:bg-highlight/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
          @click="onExpire"
        >{{ $t('dinnerShow.expire') }}</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { track } from '../../utils/analytics'
import { attend, book, cancel, createRoom, depositFor, expire, MAX_SIZE, MIN_SIZE, pendingTable, QUEUE_LIMIT } from './simulation'

const ICON_CLASS =
  'absolute bottom-3 w-10 h-10 p-0 rounded-full bg-gray-900/80 border border-gray-200/60 text-gray-100 flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-100'

const stageRef = ref(null)
const status = ref('loading')
const playing = ref(false)
const dragged = ref(false)
const pins = reactive({})
const room = ref(createRoom())
const size = ref(10) // el primer tamaño que paga depósito
// Tipo y datos, no texto: así el mensaje cambia con el idioma.
const log = ref({ id: 0, type: 'start' })

const deposit = computed(() => depositFor(size.value))
const unconfirmed = computed(() => pendingTable(room.value))

const pinStyle = (key) => ({
  transform: `translate(${pins[key]?.x ?? -999}px, ${pins[key]?.y ?? -999}px) translate(-50%, -50%)`
})

let scene
let observer
let unmounted = false

const trackAction = (action) => track('demo_interaction', { demo: 'dinner_show', action })
const write = (event) => (log.value = { ...event, id: log.value.id + 1 })

const onBook = () => {
  const event = book(room.value, size.value)
  write(event)
  if (event.type === 'queueFull') return
  scene?.sync(room.value, { confirmed: event.table })
  trackAction(event.type === 'waitlisted' ? 'waitlist' : 'book')
}

const onCancel = (number) => {
  const event = cancel(room.value, number)
  if (!event) return
  write(event)
  scene?.sync(room.value, { confirmed: event.type === 'promoted' ? number : undefined })
  trackAction('cancel')
}

const onExpire = () => {
  const { number } = unconfirmed.value
  const event = expire(room.value, unconfirmed.value)
  write(event)
  scene?.sync(room.value, { confirmed: event.type === 'expiredPromoted' ? number : undefined })
  trackAction('expire')
}

const onAttend = () => write(attend(unconfirmed.value))

const reset = () => {
  room.value = createRoom()
  write({ type: 'start' })
  scene?.sync(room.value, { instant: true })
  trackAction('reset')
}

const setPlaying = (value) => {
  playing.value = value
  scene.setPlaying(value)
}
const togglePlaying = () => {
  setPlaying(!playing.value)
  trackAction(playing.value ? 'resume' : 'pause')
}

const start = async () => {
  try {
    const { createScene } = await import('./scene')
    if (unmounted) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    scene = createScene(stageRef.value, {
      room: room.value,
      reducedMotion,
      onProject: (positions) => Object.assign(pins, positions),
      onDrag: () => (dragged.value = true)
    })
    status.value = 'ready'
    setPlaying(!reducedMotion)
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
})

onBeforeUnmount(() => {
  unmounted = true
  observer?.disconnect()
  scene?.dispose()
})
</script>
