<template>
  <!-- Captura estática y no un iframe: la web real mostraba su aviso de cookies y sus barras de scroll -->
  <div class="rounded-xl overflow-hidden shadow-xl">
    <div class="bg-gray-100 dark:bg-gray-800 px-4 py-2.5 flex items-center gap-2">
      <div class="flex gap-1.5">
        <div class="w-2.5 h-2.5 rounded-full bg-red-500"></div>
        <div class="w-2.5 h-2.5 rounded-full bg-yellow-500"></div>
        <div class="w-2.5 h-2.5 rounded-full bg-green-500"></div>
      </div>
      <div class="flex-1 bg-white dark:bg-gray-700 rounded-md px-3 py-1 text-xs text-left text-gray-500 dark:text-gray-400 truncate ml-2">
        {{ url?.replace('https://', '') || $t('projects.privateApp') }}
      </div>
    </div>
    <div ref="shotRef" class="relative aspect-[16/9] overflow-hidden" :class="print && `print-${print}`">
      <!-- Prueba de imprenta: la captura en trama de puntos, que una pasada sustituye por la imagen a color -->
      <div v-if="print" class="halftone absolute inset-0" aria-hidden="true">
        <div class="halftone-dots absolute inset-0">
          <img :src="image" alt="" class="w-full h-full object-cover object-top">
        </div>
      </div>
      <img :src="image" :alt="alt" class="shot relative block w-full h-full object-cover object-top" @animationend="print = null">
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

defineProps({
  url: { type: String, default: '' },
  image: { type: String, default: '' },
  alt: { type: String, default: '' }
})

const shotRef = ref(null)
// null = imagen normal: es lo que queda en el HTML prerenderizado, sin JS y con movimiento reducido.
const print = ref(null)
let observer

onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  print.value = 'waiting'
  observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      print.value = 'running'
    },
    { threshold: 0.4 }
  )
  observer.observe(shotRef.value)
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
/* La trama sale de sumar un degradado de puntos a la imagen y subir el contraste al máximo. */
.halftone-dots {
  background: radial-gradient(circle at center, #000, #fff) 0 0 / 6px 6px;
  filter: contrast(14);
}
.halftone-dots img {
  mix-blend-mode: hard-light;
  opacity: 0.75;
  filter: grayscale(1) brightness(1.25) blur(1px);
}
/* Una sola tinta: el acento del tema sustituye al negro. */
.halftone::after {
  content: '';
  position: absolute;
  inset: 0;
  background: hsl(var(--color-accent));
  mix-blend-mode: screen;
}
/* En oscuro, al revés: puntos de acento sobre negro, para no deslumbrar. */
.dark .halftone::after {
  mix-blend-mode: multiply;
}
.print-waiting .shot {
  clip-path: inset(0 100% 0 0);
}
.print-running .shot {
  animation: print-pass 1.1s 0.35s cubic-bezier(0.65, 0, 0.35, 1) both;
}
@keyframes print-pass {
  from { clip-path: inset(0 100% 0 0); }
  to { clip-path: inset(0); }
}
</style>
