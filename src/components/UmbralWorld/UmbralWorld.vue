<template>
  <!-- Los márgenes negativos anulan el relleno de #app: la portada va de lado a lado y pegada a la cabecera -->
  <section aria-labelledby="hero-title" class="relative overflow-hidden text-left -mx-8 -mt-8">
    <!-- Lienzo a sangre: la isla queda en su hueco, pero el agua y el vuelo de cámara no tienen bordes -->
    <div
      ref="stageRef"
      class="absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none fade-edges"
      :class="ready ? 'opacity-100' : 'opacity-0'"
      aria-hidden="true"
    ></div>

    <div
      class="relative mx-auto max-w-[90rem] min-h-[calc(100svh-4rem)] flex flex-col lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]"
    >
      <div
        class="z-10 px-6 pt-6 sm:pt-12 lg:pl-12 lg:pr-0 self-center lg:self-end transition-opacity duration-700 motion-reduce:transition-none"
        :class="leaving && 'opacity-0'"
      >
        <slot />
      </div>

      <!-- Menú: enlaces reales. Sin WebGL (o mientras carga) es una lista; con la isla, cada uno cubre su edificio. -->
      <nav
        ref="areaRef"
        :aria-label="$t('umbral.navLabel')"
        class="relative lg:col-start-2 lg:row-start-1 lg:row-span-2 flex-1 min-h-[23rem] sm:min-h-[34rem] lg:min-h-[32rem] flex items-center"
        :class="ready && 'select-none touch-pan-y cursor-grab active:cursor-grabbing'"
        @pointerdown="startDrag"
        @click.capture="cancelClickAfterDrag"
      >
        <!-- key: lista nueva al llegar la isla; si se reutilizara, el salto contaría como desplazamiento de la página (CLS) -->
        <ul :key="ready" class="list-none p-0 m-0" :class="ready ? 'absolute inset-0' : 'w-full max-w-xl mx-auto px-6 grid sm:grid-cols-2 gap-2 sm:gap-3'">
          <li v-for="{ key, path, hintAbove } in PLACES" :key="key" :class="ready && 'contents'">
            <RouterLink v-slot="{ href }" :to="localePath(path)" custom>
              <a
                :href="href"
                draggable="false"
                data-track="cta_click"
                :data-track-cta="`island_${key}`"
                class="group outline-none"
                :class="ready ? 'absolute left-0 top-0 transition-opacity duration-200' : 'block rounded-xl border-2 border-accent/40 bg-primary/80 px-5 py-2.5 sm:py-4 hover:border-highlight focus-visible:border-highlight'"
                :style="ready ? linkStyle(key) : undefined"
                @click="open($event, key, path)"
                @pointerenter="hover(key, $event)"
                @pointerleave="hover(null, $event)"
                @focus="setFocus(key, $event)"
                @blur="setFocus(null)"
              >
                <!-- Etiqueta siempre visible; la descripción aparece al destacar el edificio -->
                <span
                  v-if="ready"
                  class="absolute flex flex-col items-center -translate-x-1/2 -translate-y-1/2"
                  :style="{ left: `${boxes[key]?.labelX}px`, top: `${boxes[key]?.labelY}px` }"
                >
                  <span class="flex items-center justify-center min-h-[44px] px-1">
                    <span
                      class="rounded-full border-2 px-3 py-1 sm:px-4 sm:py-1.5 text-sm sm:text-base font-bold whitespace-nowrap shadow-lg group-focus-visible:ring-4 group-focus-visible:ring-highlight/40"
                      :class="active === key ? 'bg-highlight border-highlight text-white dark:text-gray-900' : 'bg-primary border-accent text-gray-800 dark:text-white'"
                    >{{ $t(`umbral.places.${key}.name`) }}</span>
                  </span>
                  <span
                    class="absolute hidden sm:block rounded bg-primary/90 px-2 py-0.5 text-sm whitespace-nowrap text-gray-700 dark:text-gray-200 transition-opacity duration-200"
                    :class="[active === key ? 'opacity-100' : 'opacity-0', hintAbove ? 'bottom-full' : 'top-full']"
                  >{{ $t(`umbral.places.${key}.hint`) }}</span>
                </span>
                <template v-else>
                  <span class="block text-lg font-bold text-accent group-hover:text-highlight group-focus-visible:text-highlight">{{ $t(`umbral.places.${key}.name`) }}</span>
                  <span class="block text-sm text-gray-600 dark:text-gray-300">{{ $t(`umbral.places.${key}.hint`) }}</span>
                </template>
              </a>
            </RouterLink>
          </li>
        </ul>

        <div v-if="ready" class="absolute left-4 bottom-4 lg:left-0 flex items-center gap-3" :class="leaving && 'opacity-0'">
          <button
            type="button"
            class="w-11 h-11 p-0 rounded-full bg-primary/90 border border-accent text-accent flex items-center justify-center"
            :aria-label="$t(playing ? 'umbral.pause' : 'umbral.play')"
            :title="$t(playing ? 'umbral.pause' : 'umbral.play')"
            @pointerdown.stop
            @click="setPlaying(!playing)"
          >
            <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path :d="playing ? 'M7 5h3v14H7zM14 5h3v14h-3z' : 'M8 5v14l11-7z'" />
            </svg>
          </button>
          <span
            class="hidden sm:inline text-xs text-gray-600 dark:text-gray-300 transition-opacity duration-500"
            :class="dragged ? 'opacity-0' : 'opacity-100'"
            aria-hidden="true"
          >{{ $t('umbral.sceneHint') }}</span>
        </div>
      </nav>

      <!-- En escritorio, bajo el texto; en móvil, tras la isla, para que esta se vea sin desplazarse -->
      <div
        class="z-10 px-6 pt-4 pb-10 lg:col-start-1 lg:row-start-2 lg:pt-8 lg:pl-12 lg:pr-0 transition-opacity duration-700 motion-reduce:transition-none"
        :class="leaving && 'opacity-0'"
      >
        <slot name="extra" />
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useLocalePath } from '../../composables/useLocalePath'

// El orden es el de tabulación: el mismo del menú, con el CTx tras Proyectos porque es uno de ellos.
const PLACES = [
  { key: 'about', path: '/about' },
  { key: 'projects', path: '/projects', hintAbove: true },
  { key: 'ctx', path: '/projects/2' },
  { key: 'contact', path: '/contact' }
]
const FLIGHT = 2 // segundos hasta cruzar la puerta
const CURTAIN = 1 // de ellos, los últimos en que se cierra el telón
const DRAG_THRESHOLD = 6 // píxeles

const router = useRouter()
const localePath = useLocalePath()
const passThrough = inject('passThrough')

const stageRef = ref(null)
const areaRef = ref(null)
const status = ref('loading')
const ready = computed(() => status.value === 'ready')
const playing = ref(false)
const dragged = ref(false)
const leaving = ref(false)
const boxes = shallowRef({})
const hovered = ref(null)
const focused = ref(null)
const active = computed(() => hovered.value || focused.value)

let scene
let observer
let cancelPass
let reducedMotion = false
let unmounted = false
let endDrag

const linkStyle = (key) => {
  const box = boxes.value[key]
  if (!box) return { opacity: 0 } // y no visibility: el enlace debe poder recibir el foco
  return {
    transform: `translate(${box.left}px, ${box.top}px)`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    opacity: leaving.value ? 0 : 1
  }
}

const refresh = () => scene?.highlight(active.value)
const hover = (key, event) => {
  // En táctil no hay ratón que salga: el edificio se quedaría destacado.
  if (event.pointerType === 'touch' || leaving.value) return
  hovered.value = key
  refresh()
}
const setFocus = (key, event) => {
  focused.value = key && event.target.matches(':focus-visible') ? key : null
  refresh()
}

const setPlaying = (value) => {
  playing.value = value
  scene.setPlaying(value)
}

const open = (event, key, path) => {
  // Ctrl, mayúsculas, botón central…: que el navegador abra el enlace como siempre.
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  if (leaving.value) return
  const go = () => router.push(localePath(path))
  if (!ready.value || reducedMotion) return go()
  leaving.value = true
  hovered.value = null
  focused.value = null
  refresh()
  const door = scene.flyTo(key, FLIGHT)
  cancelPass = passThrough({ ...door, delay: (FLIGHT - CURTAIN) * 1000, duration: CURTAIN * 1000 }, go)
}

// Giro propio en vez de OrbitControls: este captura el puntero y los enlaces dejarían de recibir el clic.
let turned = false
const startDrag = (event) => {
  if (!ready.value || event.button !== 0 || leaving.value) return
  endDrag?.()
  const startX = event.clientX
  let lastX = startX
  turned = false
  const move = (e) => {
    if (!turned && Math.abs(e.clientX - startX) < DRAG_THRESHOLD) return
    turned = dragged.value = true
    scene.turn((lastX - e.clientX) * 0.004)
    lastX = e.clientX
  }
  endDrag = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', endDrag)
    window.removeEventListener('pointercancel', endDrag)
    endDrag = null
    // Si se suelta fuera del menú no llega ningún clic: que no se pierda el siguiente.
    setTimeout(() => (turned = false))
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', endDrag)
  window.addEventListener('pointercancel', endDrag)
}
const cancelClickAfterDrag = (event) => {
  if (!turned) return
  turned = false
  event.preventDefault()
  event.stopPropagation()
}

const start = async () => {
  try {
    if (unmounted) return
    const { createScene } = await import('./scene')
    if (unmounted) return
    reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    scene = createScene(stageRef.value, areaRef.value, {
      reducedMotion,
      onProject: (places) => (boxes.value = places),
      onLost: () => (status.value = 'error')
    })
    const focusedLink = areaRef.value.contains(document.activeElement) && document.activeElement.dataset.trackCta
    status.value = 'ready'
    if (focusedLink) nextTick(() => areaRef.value?.querySelector(`[data-track-cta="${focusedLink}"]`)?.focus({ preventScroll: true }))
    // Con movimiento reducido el mundo arranca quieto; el botón permite ponerlo en marcha.
    setPlaying(!reducedMotion)
  } catch (error) {
    console.error('No se pudo iniciar la isla 3D', error)
    status.value = 'error'
  }
}

onMounted(() => {
  // Con el ahorro de datos activado, el menú de tarjetas basta.
  if (navigator.connection?.saveData) return
  // three.js pesa: se descarga cuando la portada ya ha cargado y está a la vista, para no retrasarla.
  observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    observer.disconnect()
    // Safari no tiene requestIdleCallback
    window.requestIdleCallback ? requestIdleCallback(start, { timeout: 2000 }) : setTimeout(start, 200)
  })
  const watchArea = () => !unmounted && observer.observe(areaRef.value)
  if (document.readyState === 'complete') watchArea()
  else window.addEventListener('load', watchArea, { once: true })
})

onBeforeUnmount(() => {
  unmounted = true
  observer?.disconnect()
  cancelPass?.()
  endDrag?.()
  scene?.dispose()
})
</script>

<style scoped>
/* El agua y el haz del faro se desvanecen en los bordes en vez de cortarse (en pantallas anchas no llega a sangre). */
.fade-edges {
  mask-image: linear-gradient(to bottom, black 90%, transparent), linear-gradient(to right, transparent, black 5% 95%, transparent);
  mask-composite: intersect;
}
</style>
