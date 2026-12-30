<template>
  <section aria-labelledby="projects-title" class="min-h-[calc(100vh-4rem)] py-16">
    <div class="text-center mb-12">
      <h1 id="projects-title" class="text-3xl md:text-4xl font-bold text-accent mb-4"><span class="text-gray-500 dark:text-gray-100">{{ $t('projects.title_first') }}</span> {{ $t('projects.title') }}</h1>
    </div>

    <!-- Proyectos Principales (primeros 3) -->
    <!-- En móvil, -mx-4 recorta el relleno de #app para aprovechar el ancho -->
    <div class="relative flex flex-col items-center justify-center -mx-4 sm:mx-0 sm:px-4 space-y-8 md:space-y-16">
      <article
        v-for="(project, index) in mainProjects"
        :key="project.id"
        class="bg-gray-800/10 dark:bg-gray-500/10 p-4 md:p-8 rounded-xl shadow-lg transition-all duration-300 hover:shadow-2xl hover:scale-[1.01] transform"
      >
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-12 items-center">
          <BrowserFrame
            :url="project.url"
            :image="getImageUrl(project.image)"
            :alt="project.title"
            :class="index % 2 === 0 ? 'lg:order-1' : 'lg:order-2'"
          />

          <!-- Project Description -->
          <div
            class="flex flex-col text-center"
            :class="index % 2 === 0 ? 'lg:order-2' : 'lg:order-1'"
          >
            <span class="text-accent font-semibold">{{ project.company }}</span>
            <h2 class="text-2xl sm:text-4xl font-bold text-gray-800 dark:text-white mb-3">{{ project.title }}</h2>
            <p class="text-gray-600 dark:text-gray-300 sm:text-lg mb-2 sm:mb-6">{{ project.description }}</p>
            <div class="flex justify-center gap-4 mt-auto pt-4">
              <a
                v-if="!project.maintenance"
                :href="project.url"
                target="_blank"
                rel="noopener noreferrer"
                data-track="project_visit"
                :data-track-project-id="project.id"
                :data-track-project-name="project.title"
                class="inline-block bg-transparent border border-accent hover:bg-accent hover:border-accent dark:hover:border-accent hover:text-gray-300 dark:hover:text-gray-700 text-gray-800 dark:text-white font-bold py-3 px-4 sm:px-6 rounded-lg transition-colors duration-300 shadow-lg"
              >
                {{ $t('projects.visitSite') }}
              </a>
              <button
                @click="goToProjectDetail(project.id)"
                class="inline-block bg-gray-800/50 border border-accent hover:bg-accent hover:border-accent dark:hover:border-accent hover:text-gray-300 dark:hover:text-gray-700 text-white font-bold py-3 px-4 sm:px-6 rounded-lg transition-colors duration-300 shadow-lg"
              >
                {{ $t('projects.viewDetails') }}
              </button>
            </div>
          </div>
        </div>
      </article>
    </div>

    <!-- Sección de Otros Proyectos -->
    <div v-if="otherProjects.length > 0" class="mt-16 md:mt-24 -mx-4 sm:mx-0 sm:px-4">
      <div class="text-center mb-12">
        <h2 class="text-2xl md:text-3xl font-bold text-gray-800 dark:text-white mb-2">{{ $t('projects.otherProjects') }}</h2>
        <p class="text-gray-500 dark:text-gray-400">{{ $t('projects.otherProjectsDescription') }}</p>
      </div>

      <!-- Grid de 2 columnas para proyectos secundarios -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-6xl mx-auto">
        <article
          v-for="project in otherProjects"
          :key="project.id"
          class="group bg-gray-800/10 dark:bg-gray-500/10 rounded-xl shadow-lg overflow-hidden transition-all duration-500 hover:shadow-2xl hover:scale-[1.02] transform cursor-pointer"
          @click="goToProjectDetail(project.id)"
        >
          <div class="p-4 pb-0">
            <BrowserFrame class="browser-screenshot" :url="project.url" :image="getImageUrl(project.image)" :alt="project.title">
              <span class="absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap bg-white/90 dark:bg-gray-900/90 text-accent font-semibold px-6 py-3 rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                {{ $t('projects.viewDetails') }}
              </span>
            </BrowserFrame>
          </div>

          <!-- Project Description -->
          <div class="p-6 text-center">
            <span class="text-accent font-semibold text-sm">{{ project.company }}</span>
            <h3 class="text-2xl font-bold text-gray-800 dark:text-white mb-2 group-hover:text-accent transition-colors duration-300">{{ project.title }}</h3>
            <p class="text-gray-600 dark:text-gray-300 text-sm mb-4 line-clamp-2">{{ project.description }}</p>
            
            <!-- Tech badges -->
            <div class="flex flex-wrap gap-2 justify-center">
              <span 
                v-for="tech in project.technologies?.slice(0, 3)" 
                :key="tech" 
                class="bg-accent/20 text-accent text-xs font-medium px-3 py-1 rounded-full"
              >
                {{ tech }}
              </span>
              <span 
                v-if="project.technologies?.length > 3" 
                class="bg-gray-500/20 text-gray-500 dark:text-gray-400 text-xs font-medium px-3 py-1 rounded-full"
              >
                +{{ project.technologies.length - 3 }}
              </span>
            </div>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import gsap from 'gsap';
import BrowserFrame from '../components/BrowserFrame.vue';
import { usePageMeta } from '../composables/usePageMeta';
import { useLocalePath } from '../composables/useLocalePath';

usePageMeta('projects', '/projects');

const { tm } = useI18n();
const router = useRouter();
const localePath = useLocalePath();

// Separar proyectos principales (primeros 3) de los secundarios
const allProjects = computed(() => tm('projects.list'));
const mainProjects = computed(() => allProjects.value.slice(0, 3));
const otherProjects = computed(() => allProjects.value.slice(3));

// Glob acotado a las imágenes de proyecto: con `new URL(`../${path}`)` Vite globaba todo src/
// (publicaba el código fuente como assets) y en el SSG dejaba rutas file:// en el HTML.
const projectImages = import.meta.glob('../assets/images/projects/*.avif', { eager: true, import: 'default' });

const getImageUrl = (path) => projectImages[`../${path}`];

const goToProjectDetail = (projectId) => {
  router.push(localePath(`/projects/${projectId}`));
};

onMounted(() => {
  // Entrada de las capturas de "Otros proyectos"
  gsap.from('.browser-screenshot', {
    y: 20,
    opacity: 0,
    duration: 0.8,
    stagger: 0.15,
    ease: 'power2.out',
    delay: 0.5
  })
})
</script>

<style scoped>
/* Line clamp utility */
.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>