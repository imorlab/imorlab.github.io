<template>
  <!-- El margen es propio: en móvil la ficha va de borde a borde -->
  <div class="px-5 md:px-8 lg:px-0 text-left lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,21rem)] lg:gap-8 lg:items-start">
    <div class="overflow-hidden rounded-2xl border border-accent/20 bg-support/10">
      <div class="relative overflow-hidden">
        <div
          ref="stageRef"
          class="relative w-full h-[320px] sm:h-[440px] lg:h-[540px] cursor-grab active:cursor-grabbing"
          role="img"
          :aria-label="$t('expoStand.sceneLabel')"
        ></div>

        <p v-if="status !== 'ready'" class="absolute inset-0 flex items-center justify-center px-6 text-center text-gray-600 dark:text-gray-300">
          {{ $t(status === 'error' ? 'expoStand.error' : 'expoStand.loading') }}
        </p>

        <template v-else>
          <!-- Atajos con ratón; con teclado y lector de pantalla se usa la lista -->
          <button
            v-for="(key, i) in LAYER_KEYS"
            :key="key"
            type="button"
            tabindex="-1"
            aria-hidden="true"
            class="absolute left-0 top-0 w-6 h-6 sm:w-8 sm:h-8 p-0 rounded-full border-2 border-highlight text-xs sm:text-sm font-bold flex items-center justify-center shadow-lg"
            :class="selected === key ? 'bg-highlight text-white dark:text-gray-900' : 'bg-primary text-gray-800 dark:text-white'"
            :style="pinStyle(key)"
            @click="toggleLayer(key)"
          >
            {{ i + 1 }}
          </button>
          <span
            class="absolute left-3 top-3 px-2 py-1 rounded bg-primary/80 text-xs text-gray-600 dark:text-gray-300 pointer-events-none transition-opacity duration-500"
            :class="dragged || selected ? 'opacity-0' : 'opacity-100'"
            aria-hidden="true"
          >{{ $t('expoStand.dragHint') }}</span>
        </template>
      </div>

      <!-- Montar y separar: el deslizador va capa a capa y los extremos hacen el recorrido entero -->
      <div class="flex items-center gap-2 sm:gap-4 px-2 sm:px-4 py-2 border-t border-accent/20">
        <button type="button" :class="END_CLASS" :disabled="status !== 'ready'" @click="goTo(0)">{{ $t('expoStand.assembled') }}</button>
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          class="flex-1 w-0 min-w-0 h-8 accent-accent cursor-pointer rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-highlight disabled:cursor-not-allowed"
          :aria-label="$t('expoStand.slider')"
          :aria-valuetext="`${explode} %`"
          :value="explode"
          :disabled="status !== 'ready'"
          @input="onSlide"
          @change="trackAction('slider')"
        />
        <button type="button" :class="END_CLASS" :disabled="status !== 'ready'" @click="goTo(100)">{{ $t('expoStand.exploded') }}</button>
      </div>
    </div>

    <!-- En escritorio, cada explicación se abre bajo su botón. Por debajo de lg los botones forman una fila
         junto a la maqueta y la explicación va detrás (order), para no perderla de vista al elegir. -->
    <div class="mt-4 lg:mt-0 flex flex-wrap lg:flex-col lg:flex-nowrap gap-2">
      <template v-for="(key, i) in LAYER_KEYS" :key="key">
        <button
          type="button"
          class="order-1 lg:order-none flex items-center gap-2 lg:gap-3 lg:w-full px-2.5 py-2 lg:px-4 lg:py-3 rounded-xl border text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-highlight"
          :class="selected === key ? 'border-highlight bg-highlight/10' : 'border-accent/20 bg-support/10 hover:border-accent'"
          :aria-expanded="selected === key"
          :aria-controls="`expo-stand-${key}`"
          @click="toggleLayer(key)"
        >
          <span
            class="flex-shrink-0 w-6 h-6 lg:w-8 lg:h-8 rounded-full flex items-center justify-center text-xs lg:text-sm font-bold"
            :class="selected === key ? 'bg-highlight text-white dark:text-gray-900' : 'bg-accent/20 text-accent'"
            aria-hidden="true"
          >{{ i + 1 }}</span>
          <span class="text-sm">
            <span class="block text-gray-800 dark:text-white lg:text-gray-600 lg:dark:text-gray-300">{{ $t(`expoStand.layers.${key}.piece`) }}</span>
            <span class="hidden lg:block text-base font-bold text-gray-800 dark:text-white">{{ $t(`expoStand.layers.${key}.name`) }}</span>
          </span>
        </button>
        <div v-show="selected === key" :id="`expo-stand-${key}`" class="order-2 lg:order-none w-full mt-1 lg:mt-0 lg:pl-4 lg:pb-2 lg:border-l-4 lg:border-highlight">
          <h3 class="lg:hidden text-lg font-bold text-gray-800 dark:text-white mb-1">{{ $t(`expoStand.layers.${key}.name`) }}</h3>
          <p class="text-gray-600 dark:text-gray-300">{{ $t(`expoStand.layers.${key}.text`) }}</p>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { track } from '../../utils/analytics'

// De abajo arriba, en el mismo orden que scene.js
const LAYER_KEYS = ['base', 'web', 'tickets', 'map', 'office']
const END_CLASS =
  'px-2 py-2 rounded-lg bg-transparent text-sm font-semibold text-accent hover:bg-accent/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-highlight disabled:opacity-60 disabled:cursor-not-allowed'

const stageRef = ref(null)
const status = ref('loading')
const selected = ref(null)
const explode = ref(0) // 0 = montado, 100 = separado
const dragged = ref(false)
const pins = reactive({})

const pinStyle = (key) => ({
  transform: `translate(${pins[key]?.x ?? -999}px, ${pins[key]?.y ?? -999}px) translate(-50%, -50%)`
})

let scene
let observer
let touched = false // ya ha usado los controles de montaje
let unmounted = false
let sliding = false // el deslizador manda: la escena lo sigue y no debe devolverle valores intermedios

const trackAction = (action) => track('demo_interaction', { demo: 'expo_stand', action })

const select = (key) => {
  selected.value = key
  scene?.select(key)
}
const toggleLayer = (key) => {
  select(selected.value === key ? null : key)
  if (selected.value) trackAction(`layer_${key}`)
}

// Al montar o separar se vuelve al plano general: con la cámara en una pieza no se vería.
const goTo = (value) => {
  touched = true
  sliding = false
  select(null)
  scene.explodeTo(value / 100, 2)
  trackAction(value ? 'separate' : 'assemble')
}
const onSlide = (event) => {
  touched = true
  sliding = true
  if (selected.value) select(null)
  explode.value = Number(event.target.value)
  scene.explodeTo(explode.value / 100, 0.5)
}

const start = async () => {
  try {
    const { createScene } = await import('./scene')
    if (unmounted) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    explode.value = reducedMotion ? 0 : 100
    scene = createScene(stageRef.value, {
      reducedMotion,
      explode: explode.value / 100,
      onProject: (positions) => Object.assign(pins, positions),
      onExplode: (value) => {
        if (!sliding) explode.value = Math.round(value * 100)
      },
      onDrag: () => (dragged.value = true)
    })
    status.value = 'ready'
    // Una capa elegida mientras cargaba
    if (selected.value) scene.select(selected.value)
    if (reducedMotion) return

    // Se monta sola una vez, cuando ya se ve buena parte de la maqueta.
    observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        if (!touched) scene.explodeTo(0, 3.2)
      },
      { threshold: 0.5 }
    )
    observer.observe(stageRef.value)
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
