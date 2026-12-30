<template>
  <section ref="rootRef" class="triptych text-left scroll-mt-24" aria-labelledby="cv-triptych-title">
    <h2 id="cv-triptych-title" class="sr-only">{{ $t('cvTriptych.title') }}</h2>

    <div class="stage" :class="{ 'is-open': open }">
      <!-- Huella del folleto en la mesa: anuncia qué hay a cada lado mientras está cerrado -->
      <div class="footprint" aria-hidden="true">
        <span>{{ $t('about.experience.title') }}</span>
        <span></span>
        <span>{{ $t('cvTriptych.work') }}</span>
      </div>

      <div class="sheet">
        <div class="cast cast-base"></div>
        <div class="cast cast-first"></div>
        <div class="cast cast-last"></div>

        <!-- Cara interior. inert solo tras montar: sin JavaScript el contenido debe seguir siendo accesible -->
        <div ref="firstPanelRef" class="face panel-first" :inert="mounted && !open">
          <h3 ref="firstHeadingRef" tabindex="-1" class="heading">{{ $t('about.experience.title') }}</h3>
          <p class="mt-4 flex items-end gap-3">
            <span class="text-7xl font-extrabold tracking-tighter leading-[0.8] text-highlight">{{ figure('years') }}</span>
            <span class="soft text-sm leading-tight max-w-[7rem]">{{ $t('about.experience.stats.years_label') }}</span>
          </p>
          <ol class="mt-7 space-y-5 list-none p-0">
            <li v-for="job in tm('about.experience.positions')" :key="job.company" class="border-l-4 border-accent pl-4">
              <p class="font-bold leading-snug">{{ job.company }}</p>
              <p class="text-sm">{{ job.role }}</p>
              <p class="soft text-sm">{{ job.period }}</p>
              <p class="soft text-sm">{{ job.type }}</p>
            </li>
          </ol>
          <dl class="mt-auto pt-6 text-sm space-y-3">
            <div v-for="edu in tm('about.education.items')" :key="edu.field">
              <dt class="font-bold text-accent">{{ $t('about.education.title') }}</dt>
              <dd>{{ edu.field }}</dd>
              <dd class="soft">{{ edu.school }}, {{ edu.period }}</dd>
            </div>
            <div>
              <dt class="font-bold text-accent">{{ $t('about.skills.categories.languages.title') }}</dt>
              <dd v-for="language in tm('about.skills.categories.languages.items')" :key="language">{{ language }}</dd>
            </div>
          </dl>
        </div>

        <div class="face panel-middle" :inert="mounted && !open">
          <h3 class="heading">{{ $t('cvTriptych.projects') }}</h3>
          <ul class="mt-5 flex-1 flex flex-col gap-4 list-none p-0">
            <li v-for="project in projects" :key="project.id" class="flex-1 flex">
              <router-link :to="localePath(`/projects/${project.id}`)" class="ticket group">
                <span class="ticket-stub">{{ project.figure }}</span>
                <span class="ticket-body">
                  <span class="font-bold leading-snug">{{ project.company }}</span>
                  <span class="soft text-sm leading-snug">{{ project.label }}</span>
                  <span class="mt-1 text-sm font-semibold text-accent group-hover:underline">{{ $t('projects.viewDetails') }} <span aria-hidden="true">→</span></span>
                </span>
              </router-link>
            </li>
          </ul>
        </div>

        <div class="face panel-last" :inert="mounted && !open">
          <h3 class="heading">{{ $t('cvTriptych.work') }}</h3>
          <p class="soft text-sm mt-1">{{ $t('cvTriptych.workNote') }}</p>
          <ol class="mt-3 list-none p-0">
            <li v-for="(step, i) in tm('about.ai.steps')" :key="step.title" class="flex items-baseline gap-3 text-xl font-bold tracking-tight">
              <span class="text-highlight tabular-nums" aria-hidden="true">{{ i + 1 }}</span>{{ step.title }}
            </li>
          </ol>
          <h4 class="mt-5 font-bold">{{ $t('about.cv_technologies') }}</h4>
          <dl class="mt-2 text-sm space-y-2">
            <div v-for="group in technologies" :key="group.title">
              <dt class="font-bold text-accent">{{ group.title }}</dt>
              <dd class="leading-snug">{{ group.items }}</dd>
            </div>
          </dl>
          <div class="mt-auto pt-6 flex flex-wrap gap-2">
            <button type="button" class="action action-solid" @click="emit('download')">{{ $t('about.download_cv') }}</button>
            <button type="button" class="action action-line" :aria-label="$t('cvTriptych.closeLabel')" @click="close">{{ $t('cvTriptych.close') }}</button>
          </div>
        </div>

        <!-- Dorso de la solapa: se ve mientras se despliega el último cuerpo -->
        <div class="face back back-flap" aria-hidden="true">
          <span v-for="project in projects" :key="project.id">{{ project.figure }}</span>
        </div>

        <!-- Portada: es el dorso del cuerpo que se abre primero -->
        <div class="face back back-cover" :inert="open" @click="openUp">
          <svg class="cover-art" viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 40 100 0v160L0 200z" opacity=".16" />
            <path d="M100 0 200 40v160L100 160z" opacity=".32" />
            <path d="M200 40 300 0v160L200 200z" opacity=".16" />
          </svg>
          <p class="relative text-sm font-semibold">{{ $t('cvTriptych.title') }}</p>
          <p class="relative mt-3 text-5xl font-extrabold tracking-tighter leading-[0.95]">Israel<br />Moreno</p>
          <div class="relative mt-auto">
            <p class="text-lg font-bold leading-tight">{{ role[0] }}</p>
            <p v-if="role[1]" class="mt-1 text-sm leading-snug">{{ role[1] }}</p>
            <button ref="openButtonRef" type="button" class="action action-cover mt-5">
              {{ $t('cvTriptych.open') }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLocalePath } from '../../composables/useLocalePath'
import { track } from '../../utils/analytics'

const emit = defineEmits(['download'])

// Proyectos con pasarela de pago y la cifra que los resume (about.experience.stats)
const PROJECT_STATS = { 2: 'tickets', 6: 'diners', 3: 'leads' }
const PROJECT_IDS = [2, 6, 3]
const TECH_GROUPS = ['backend', 'frontend', 'payments', 'ai']

const { t, tm, locale } = useI18n()
const localePath = useLocalePath()

const rootRef = ref(null)
const firstPanelRef = ref(null)
const firstHeadingRef = ref(null)
const openButtonRef = ref(null)
const open = ref(false)
const mounted = ref(false)

// Mismo formato que los contadores de "Sobre mí": +7.000
const figure = (key) =>
  `+${parseInt(t(`about.experience.stats.${key}`), 10).toLocaleString(locale.value, { useGrouping: 'always' })}`

const role = computed(() => t('home.role').split(' · '))

const projects = computed(() =>
  PROJECT_IDS.map((id) => ({
    id,
    company: tm('projects.list').find((project) => project.id === id)?.company,
    figure: figure(PROJECT_STATS[id]),
    label: t(`about.experience.stats.${PROJECT_STATS[id]}_label`)
  }))
)

const technologies = computed(() =>
  TECH_GROUPS.map((key) => {
    const group = tm(`about.skills.categories.${key}`)
    return { title: group.title, items: group.items.map((item) => item.name).join(', ') }
  })
)

// El control pulsado queda inerte: el foco pasa a lo que acaba de aparecer.
const openUp = async () => {
  if (open.value) return
  open.value = true
  track('demo_interaction', { demo: 'cv_triptych', action: 'open' })
  await nextTick()
  firstHeadingRef.value.focus({ preventScroll: true })
}

const close = async () => {
  open.value = false
  track('demo_interaction', { demo: 'cv_triptych', action: 'close' })
  await nextTick()
  openButtonRef.value.focus({ preventScroll: true })
  // En vertical el botón de cerrar está muy por debajo de la portada.
  if (rootRef.value.getBoundingClientRect().top < 0) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    rootRef.value.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
  }
}

let resizeObserver
onMounted(() => {
  mounted.value = true
  // Alto real de un cuerpo: en vertical, el hueco de la página crece con los pliegues.
  resizeObserver = new ResizeObserver(() => {
    rootRef.value?.style.setProperty('--panel-h', `${firstPanelRef.value.offsetHeight}px`)
  })
  resizeObserver.observe(firstPanelRef.value)
})
onBeforeUnmount(() => resizeObserver?.disconnect())
</script>

<style scoped>
/* Pliegue de cada bisagra: 1 = cerrado, 0 = plano. Registradas para poder animarlas;
   giro, sombreado, sombra y alto salen de estos dos números y no se desacompasan. */
@property --cvt-first {
  syntax: '<number>';
  inherits: true;
  initial-value: 1;
}
@property --cvt-last {
  syntax: '<number>';
  inherits: true;
  initial-value: 1;
}

.triptych {
  container-type: inline-size;
  /* Al ladearse, la hoja (tres cuerpos de alto) ensancharía la página en móvil; el margen salva esquina y sombra */
  margin-inline: -1.5rem;
  padding-inline: 1.5rem;
  overflow-x: clip;
  /* #app se ajusta a su contenido y un contenedor de tamaño no aporta ancho: sin esto encogería la página */
  contain-intrinsic-inline-size: min(75rem, 100vw - 10rem);
  --paper: color-mix(in srgb, hsl(var(--color-primary)) 35%, white);
  --ink: theme('colors.gray.800');
  --ink-soft: theme('colors.gray.600');
  --on-accent: white;
  --shadow: 0.3;
  --glint: 0.5;
}
.dark .triptych {
  --paper: color-mix(in srgb, hsl(var(--color-primary)) 86%, hsl(var(--color-support)));
  --ink: white;
  --ink-soft: theme('colors.gray.300');
  --on-accent: hsl(var(--color-primary));
  --shadow: 0.7;
  --glint: 0.06;
}

/* ---------- Vertical (por defecto): se despliega hacia abajo ---------- */
.stage {
  --cvt-first: 1;
  --cvt-last: 1;
  position: relative;
  max-width: 34rem;
  margin-inline: auto;
  perspective: 3600px;
  perspective-origin: 50% calc(var(--panel-h, 37rem) / 2);
  height: calc(var(--panel-h, 37rem) * (3 - var(--cvt-first) - var(--cvt-last)));
  transition:
    --cvt-last 0.85s cubic-bezier(0.5, 0, 0.3, 1),
    --cvt-first 1s cubic-bezier(0.5, 0, 0.25, 1) 0.6s;
}
.stage.is-open {
  --cvt-first: 0;
  --cvt-last: 0;
  transition:
    --cvt-first 1.1s cubic-bezier(0.5, 0, 0.25, 1),
    --cvt-last 1s cubic-bezier(0.45, 0, 0.2, 1) 0.8s;
}

.sheet {
  --turn-first: calc(var(--cvt-first) * 178deg);
  --turn-last: calc(var(--cvt-last) * 180deg);
  /* Separación entre capas: sin ella, los cuerpos plegados se atraviesan */
  --lift: calc(var(--cvt-first) * 3px);
  --lift-last: calc(var(--cvt-last) * 1px);
  --pose-first: translateZ(var(--lift)) rotateX(var(--turn-first));
  --pose-last: translateZ(var(--lift)) translateY(-100%) rotateX(var(--turn-first)) translateY(100%)
    translateZ(var(--lift-last)) rotateX(var(--turn-last));
  --flip: translateY(50%) rotateX(180deg) translateY(-50%);
  display: grid;
  /* Cuerpos iguales: si no, al plegarlos asomaría el de debajo */
  grid-template-rows: repeat(3, minmax(37rem, 1fr));
  transform-style: preserve-3d;
  transform-origin: 50% calc(var(--panel-h, 37rem) / 2);
  transform: rotateZ(calc(var(--cvt-first) * -1.5deg));
  pointer-events: none;
}

.face {
  position: relative;
  grid-column: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 1.5rem 1.25rem;
  color: var(--ink);
  background-color: var(--paper);
  backface-visibility: hidden;
  pointer-events: auto;
  transform-origin: 50% 0;
}
.panel-first { grid-row: 1; }
.panel-middle { grid-row: 2; transform: var(--pose-first); }
.panel-last { grid-row: 3; transform: var(--pose-last); }
.back-cover { grid-row: 2; transform: var(--pose-first) var(--flip); }
.back-flap { grid-row: 3; transform: var(--pose-last) var(--flip); }

/* Marca de la doblez, visible también con el folleto plano */
.face::before,
.face::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.panel-first::before { background: linear-gradient(to top, rgb(0 0 0 / 0.16), transparent 1.75rem); }
.panel-middle::before {
  background:
    linear-gradient(to bottom, rgb(255 255 255 / var(--glint)), transparent 1.25rem),
    linear-gradient(to top, rgb(0 0 0 / 0.16), transparent 1.75rem);
}
.panel-last::before { background: linear-gradient(to bottom, rgb(255 255 255 / var(--glint)), transparent 1.25rem); }

/* Luz: cada cara se oscurece según se aparta de ella */
.face::after { background: black; opacity: 0; }
.panel-middle::after { opacity: calc(var(--cvt-first) * 0.7); }
.panel-last::after { opacity: calc(var(--cvt-last) * 0.7); }
.back-cover::after { opacity: calc(sin(var(--cvt-first) * 180deg) * 0.5); }
.back-flap::after { opacity: calc(sin(var(--cvt-last) * 180deg) * 0.4 + var(--cvt-first) * 0.4); }
/* Sombra que el cuerpo levantado arroja sobre el que queda fijo */
.panel-first::after {
  background: linear-gradient(to top, black, transparent 85%);
  opacity: calc(sin(var(--cvt-first) * 180deg) * 0.45);
}

/* Sombra sobre la mesa: se estira a medida que el cuerpo baja */
.cast {
  grid-column: 1;
  background: rgb(0 0 0 / var(--shadow));
  filter: blur(14px);
  transform-origin: 50% 0;
}
.cast-base { grid-row: 1; transform: translate3d(0, 10px, -2px); }
.cast-first { grid-row: 2; opacity: max(0, cos(var(--cvt-first) * 180deg)); transform: translate3d(0, 10px, -2px) scaleY(max(0.001, cos(var(--cvt-first) * 180deg))); }
.cast-last {
  grid-row: 3;
  opacity: calc((1 - var(--cvt-first)) * max(0, cos(var(--cvt-last) * 180deg)));
  transform: translate3d(0, 10px, -2px) scaleY(max(0.001, cos(var(--cvt-last) * 180deg)));
}
.footprint { display: none; }

/* ---------- Horizontal: el cuerpo central queda fijo y se abren los lados ---------- */
@container (min-width: 860px) {
  .stage {
    max-width: none;
    height: auto;
    padding: 4rem 2.5rem;
    perspective: 3400px;
    perspective-origin: 50% 40%;
    border: 1px solid hsl(var(--color-accent) / 0.2);
    border-radius: 1rem;
    background-color: hsl(var(--color-support) / 0.1);
    overflow: hidden;
  }
  .sheet {
    --pose-first: translateZ(var(--lift)) rotateY(var(--turn-first));
    --pose-last: translateZ(var(--lift-last)) rotateY(calc(var(--turn-last) * -1));
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-rows: minmax(34rem, auto);
    transform-origin: 50% 50%;
    transform: rotateX(calc(var(--cvt-first) * 12deg)) rotateZ(calc(var(--cvt-first) * -3deg));
  }
  .face { grid-row: 1; padding: 1.75rem; }
  .panel-first, .back-cover { grid-column: 1; transform-origin: 100% 50%; }
  .panel-middle { grid-column: 2; transform: none; }
  .panel-last, .back-flap { grid-column: 3; transform-origin: 0 50%; }
  .panel-first { transform: var(--pose-first); }
  .back-cover { transform: var(--pose-first) translateX(-50%) rotateY(180deg) translateX(50%); }
  .back-flap { transform: var(--pose-last) translateX(50%) rotateY(180deg) translateX(-50%); }

  .panel-first::before { background: linear-gradient(to left, rgb(0 0 0 / 0.16), transparent 2rem); }
  .panel-middle::before {
    background:
      linear-gradient(to right, rgb(255 255 255 / var(--glint)), transparent 1.5rem),
      linear-gradient(to left, rgb(0 0 0 / 0.16), transparent 2rem);
  }
  .panel-last::before { background: linear-gradient(to right, rgb(255 255 255 / var(--glint)), transparent 1.5rem); }
  .panel-first::after { background: black; opacity: calc(var(--cvt-first) * 0.7); }
  .panel-middle::after {
    background:
      linear-gradient(to left, black, transparent 85%);
    opacity: calc(sin(var(--cvt-last) * 180deg) * 0.45);
  }
  .back-flap::after { opacity: calc(sin(var(--cvt-last) * 180deg) * 0.4 + sin(var(--cvt-first) * 180deg) * 0.12); }

  .cast { grid-row: 1; }
  .cast-base { grid-column: 2; transform: translate3d(0, 14px, -2px); }
  .cast-first {
    grid-column: 1;
    transform-origin: 100% 50%;
    transform: translate3d(0, 14px, -2px) scaleX(max(0.001, cos(var(--cvt-first) * 180deg)));
  }
  .cast-last {
    grid-column: 3;
    opacity: max(0, cos(var(--cvt-last) * 180deg));
    transform-origin: 0 50%;
    transform: translate3d(0, 14px, -2px) scaleX(max(0.001, cos(var(--cvt-last) * 180deg)));
  }

  .footprint {
    position: absolute;
    inset: 4rem 2.5rem;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    opacity: var(--cvt-first);
  }
  .footprint span {
    display: flex;
    align-items: flex-end;
    padding: 1.25rem;
    border: 1px dashed hsl(var(--color-accent) / 0.45);
    color: var(--ink-soft);
    font-size: 0.875rem;
  }
  .footprint span:first-child { border-right: 0; }
  .footprint span:last-child { border-left: 0; justify-content: flex-end; }
}

/* ---------- Impresión ---------- */
.heading {
  font-size: 1.375rem;
  line-height: 1.2;
  font-weight: 800;
  letter-spacing: -0.02em;
}
.heading:focus { outline: none; }
.heading:focus-visible { outline: 2px solid hsl(var(--color-highlight)); outline-offset: 4px; }
.soft { color: var(--ink-soft); text-wrap: balance; }

.back { background-color: hsl(var(--color-accent)); color: var(--on-accent); }
.back-cover { cursor: pointer; }
.cover-art {
  position: absolute;
  left: 0;
  top: 34%;
  width: 100%;
  height: 34%;
  fill: currentColor;
}
.back-flap {
  justify-content: space-between;
  overflow: hidden;
  background-color: hsl(var(--color-highlight));
  font-size: 5.5rem;
  line-height: 1;
  font-weight: 800;
  letter-spacing: -0.06em;
}

/* Cada proyecto es una entrada con su matriz troquelada */
.ticket {
  position: relative;
  flex: 1;
  display: flex;
  min-width: 0;
  color: var(--ink);
  border-radius: 0.375rem;
  background: hsl(var(--color-support) / 0.16);
}
.ticket:hover { background: hsl(var(--color-support) / 0.26); }
.ticket-stub {
  flex: 0 0 6.25rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 0.375rem 0 0 0.375rem;
  background: hsl(var(--color-accent));
  color: var(--on-accent);
  font-size: 1.5rem;
  font-weight: 800;
  letter-spacing: -0.04em;
}
.ticket-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 0.75rem 0.75rem 0.75rem 1rem;
}
/* Muescas del troquel */
.ticket::before,
.ticket::after {
  content: '';
  position: absolute;
  left: 5.75rem;
  width: 1rem;
  height: 0.5rem;
  background: var(--paper);
}
.ticket::before { top: 0; border-radius: 0 0 1rem 1rem; }
.ticket::after { bottom: 0; border-radius: 1rem 1rem 0 0; }

.action {
  min-height: 2.75rem;
  padding: 0.5rem 1.125rem;
  border-radius: 0.375rem;
  border: 2px solid transparent;
  font-size: 0.9375rem;
  font-weight: 700;
}
.action-solid { background: hsl(var(--color-accent)); color: var(--on-accent); }
.action-line { background: transparent; border-color: hsl(var(--color-accent)); color: hsl(var(--color-accent)); }
.action-cover { background: var(--on-accent); color: hsl(var(--color-accent)); }
.dark .action-cover { color: white; }
.action:hover { text-decoration: underline; text-underline-offset: 3px; }
.action:focus-visible,
.ticket:focus-visible { outline: 3px solid hsl(var(--color-highlight)); outline-offset: 3px; }
.action-cover:focus-visible { outline-color: var(--on-accent); }

/* Horizontal justo (tablet apaisada): se recorta el margen para no estrechar el texto */
@container (min-width: 860px) and (max-width: 1000px) {
  .stage { padding: 4rem 1.5rem; }
  .footprint { inset: 4rem 1.5rem; }
  .face { padding: 1.5rem 1.25rem; }
  .ticket-stub { flex-basis: 5rem; font-size: 1.25rem; }
  .ticket::before,
  .ticket::after { left: 4.5rem; }
  .action { padding-inline: 0.75rem; }
}

@media (prefers-reduced-motion: reduce) {
  .stage,
  .stage.is-open { transition: none; }
}
/* Sin JavaScript no hay botón que valga: el folleto se muestra abierto */
@media (scripting: none) {
  .stage { --cvt-first: 0; --cvt-last: 0; }
}
</style>
