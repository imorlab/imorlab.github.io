<template>
  <UmbralWorld>
    <div class="text-center lg:text-left">
      <!-- En móvil, el retrato va junto al saludo para dejar sitio a la isla -->
      <div class="flex sm:block items-center justify-center gap-3 text-left sm:text-center lg:text-left">
        <img
          :src="avatar"
          alt="Israel Moreno"
          width="112"
          height="112"
          class="w-14 h-14 sm:w-24 sm:h-24 shrink-0 sm:mb-5 sm:mx-auto lg:mx-0 rounded-full border-2 border-accent object-cover"
        />
        <h1 id="hero-title" class="text-3xl sm:text-5xl xl:text-6xl font-bold">
          <span class="text-gray-500 dark:text-gray-100">{{ $t('home.greeting') }}</span>
          <span class="text-accent block sm:mt-2">Israel Moreno</span>
        </h1>
      </div>
      <p class="mt-4 sm:mt-6 text-lg sm:text-2xl text-gray-600 dark:text-gray-100 max-w-xl mx-auto lg:mx-0 [text-wrap:balance]">{{ $t('home.role') }}</p>
      <p class="hidden sm:block mt-4 text-lg text-gray-600 dark:text-gray-300 max-w-xl mx-auto lg:mx-0 [text-wrap:balance]">{{ $t('home.description') }}</p>
      <div class="mt-5 sm:mt-8 flex flex-wrap gap-3 sm:gap-4 justify-center lg:justify-start">
        <RouterLink
          :to="localePath('/about')"
          data-track="cta_click"
          data-track-cta="about"
          class="inline-flex items-center px-3 py-2.5 sm:px-6 sm:py-3 rounded-lg border-2 border-accent text-accent bg-primary/60 hover:bg-accent hover:text-primary transition-colors duration-300 sm:text-lg font-medium"
        >
          {{ $t('home.cta') }}
          <Icon icon="heroicons:arrow-right" class="ml-2 w-5 h-5" />
        </RouterLink>
        <RouterLink
          :to="localePath('/contact')"
          data-track="cta_click"
          data-track-cta="contact"
          class="inline-flex items-center px-3 py-2.5 sm:px-6 sm:py-3 rounded-lg border-2 border-highlight bg-highlight text-white dark:text-gray-900 hover:bg-primary hover:text-highlight dark:hover:text-highlight transition-colors duration-300 sm:text-lg font-medium"
        >
          {{ $t('home.contact') }}
          <Icon icon="heroicons:envelope" class="ml-2 w-5 h-5" />
        </RouterLink>
      </div>
    </div>
    <template #extra>
      <AskAI title="askAi.or_title" class="text-center lg:text-left" />
    </template>
  </UmbralWorld>
</template>

<script setup>
import { Icon } from '@iconify/vue'
import AskAI from '../components/AskAI.vue'
import UmbralWorld from '../components/UmbralWorld/UmbralWorld.vue'
import { usePageMeta } from '../composables/usePageMeta'
import { useLocalePath } from '../composables/useLocalePath'
import avatar from '../assets/images/avatar.avif'

usePageMeta('home', '/')
const localePath = useLocalePath()
</script>
