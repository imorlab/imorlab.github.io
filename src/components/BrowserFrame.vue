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
    <div
      ref="shotRef"
      class="print relative aspect-[16/9] overflow-hidden"
      :class="{ seen }"
      @pointerenter="aim"
      @pointermove="aim"
      @pointerleave="aim"
    >
      <!-- Prueba de imprenta: la captura en trama de puntos; el color se abre en círculo desde el cursor -->
      <div class="halftone absolute inset-0 bg-black" aria-hidden="true">
        <div class="halftone-dots absolute inset-0">
          <img :src="image" alt="" class="w-full h-full object-cover object-top">
        </div>
      </div>
      <img :src="image" :alt="alt" class="shot relative block w-full h-full object-cover object-top">
      <div class="ring absolute inset-0 pointer-events-none" aria-hidden="true"></div>
      <slot />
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
const seen = ref(false)
let observer

// El círculo sigue al cursor y, al salir, se cierra hacia el punto por el que se ha ido.
const aim = (event) => {
  const box = shotRef.value.getBoundingClientRect()
  shotRef.value.style.setProperty('--x', `${event.clientX - box.left}px`)
  shotRef.value.style.setProperty('--y', `${event.clientY - box.top}px`)
}

onMounted(() => {
  // Sin cursor (táctil) no hay forma de descubrirla: se revela al llegar a ella.
  if (window.matchMedia('(hover: hover)').matches) return
  observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      seen.value = true
    },
    { threshold: 0.6 }
  )
  observer.observe(shotRef.value)
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
/* Registrada para poder animarla: el recorte y el aro salen del mismo radio. */
@property --reveal {
  syntax: '<length>';
  inherits: true;
  initial-value: -4px;
}

/* Sin JavaScript o con movimiento reducido se ve la captura normal. */
.halftone,
.ring {
  display: none;
}

@media (scripting: enabled) and (prefers-reduced-motion: no-preference) {
  .print {
    --reveal: -4px;
    transition: --reveal 0.55s cubic-bezier(0.5, 0, 0.2, 1);
  }
  /* También al llegar con el teclado a los enlaces de la tarjeta */
  .print:hover,
  .print.seen,
  article:has(:focus-visible) .print {
    --reveal: 75rem;
    transition: --reveal 1.1s cubic-bezier(0.6, 0, 0.7, 0.4);
  }
  .halftone,
  .ring {
    display: block;
  }
  .shot {
    clip-path: circle(max(0px, var(--reveal)) at var(--x, 50%) var(--y, 50%));
  }
  .ring {
    background: radial-gradient(
      circle at var(--x, 50%) var(--y, 50%),
      transparent calc(var(--reveal) - 3px),
      hsl(var(--color-highlight)) calc(var(--reveal) - 2px) var(--reveal),
      transparent calc(var(--reveal) + 1px)
    );
  }
}

/* La trama sale de sumar un degradado de puntos a la imagen y subir el contraste al máximo. */
.halftone-dots {
  background: radial-gradient(circle at center, #000, #fff) 0 0 / 6px 6px;
  filter: contrast(14);
}
.halftone-dots img {
  mix-blend-mode: hard-light;
  opacity: 0.75;
  filter: grayscale(1) brightness(0.92) blur(1px);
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
/* Las capturas de fondo blanco quedarían como un bloque de acento puro */
.dark .halftone-dots {
  opacity: 0.8;
}
</style>
