<template>
  <div class="relative min-h-screen bg-primary text-gray-300">
    <HalftoneBackground />

    <!-- Main Content Wrapper -->
    <div class="relative z-10">
      <!-- Navigation -->
      <header>
      <nav class="fixed top-0 left-0 right-0 z-50 bg-primary/15 backdrop-blur-md border-b border-accent/10">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="flex items-center justify-between h-16">
            <!-- Logo -->
            <RouterLink :to="localePath('/')" class="text-accent hover:text-accent/80 transition-colors duration-300">
              <span class="text-xl font-bold">IM</span>
            </RouterLink>
            
            <!-- Navigation Links and Theme/Language Switchers -->
            <div class="flex items-center gap-4">
              <div class="hidden md:flex items-center gap-4">
                <RouterLink
                  v-for="item in navItems"
                  :key="item.route"
                  :to="localePath(item.route)"
                  class="px-3 py-2 text-sm font-medium transition-colors duration-300 hover:text-accent"
                  :class="[$route.path === localePath(item.route) ? 'text-accent font-bold' : 'text-gray-500']"
                >
                  {{ $t(item.label) }}
                </RouterLink>
              </div>

              <div class="flex items-center gap-2">
                <ThemeSwitcher />
                <LanguageSwitcher />
                <!-- Mobile menu button -->
                <button 
                  @click="isMenuOpen = !isMenuOpen"
                  class="md:hidden inline-flex items-center justify-center p-2 rounded-md hover:bg-accent/10 focus:outline-none transition-colors duration-300"
                  :class="[isDark ? 'bg-primary/10 hover:bg-primary/30' : 'bg-white/10 hover:bg-white/30']"
                  >
                  <span class="flex items-center justify-center w-6 h-6">
                    <Icon
                      :icon="isMenuOpen ? 'heroicons:x-mark' : 'heroicons:bars-3'" 
                      class="w-6 h-6 text-accent"
                    />
                  </span>
                </button>
              </div>
            </div>
          </div>
          <!-- Mobile Navigation Menu -->
          <div 
            v-show="isMenuOpen"
            class="md:hidden bg-primary/95 backdrop-blur-md border-t border-accent/10"
          >
            <div class="px-2 pt-2 pb-3 space-y-1">
              <RouterLink
                v-for="item in navItems"
                :key="item.route"
                :to="localePath(item.route)"
                @click="isMenuOpen = false"
                class="block px-3 py-2 text-base font-medium transition-colors duration-300 hover:text-accent rounded-md"
                :class="[$route.path === localePath(item.route) ? 'text-accent font-bold bg-accent/10' : 'text-gray-400']"
              >
                {{ $t(item.label) }}
              </RouterLink>
            </div>
          </div>
        </div>
      </nav>
      </header>

      <!-- Main Content -->
      <main class="pt-16">
        <RouterView v-slot="{ Component }">
          <Transition
            name="fade"
            mode="out-in"
            :duration="curtain?.covered ? 0 : undefined"
            @before-leave="beforeLeave"
            @enter="enter"
            @after-enter="afterEnter"
          >
            <component :is="Component" />
          </Transition>
        </RouterView>
      </main>
      <PageCurtain ref="curtain" />

      <!-- Footer -->
      <footer class="bg-secondary py-6">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div class="flex flex-col items-center gap-2 text-sm text-gray-500 dark:text-gray-300">
            <p>
              {{ $t('footer.created') }}
              <span 
                @click="pulseHeart" 
                class="text-purple-500 cursor-pointer text-lg inline-block transition-transform"
                :class="{ 'heart-pulse': isPulsing }"
              >💜</span>
              {{ $t('footer.hosted') }} 
              <a href="https://pages.github.com/" class="text-accent hover:text-accent/80 transition-colors duration-300">GitHub Pages</a>
            </p>
            
            <p>Copyright {{ new Date().getFullYear() }}. {{ $t('footer.rights') }}</p>

            <button
              type="button"
              class="p-0 border-0 bg-transparent text-accent hover:text-accent/80 transition-colors duration-300"
              @click="openConsentBanner"
            >
              {{ $t('cookies.settings') }}
            </button>
          </div>
        </div>
      </footer>
    </div>

    <!-- ChatBot -->
    <ChatBot />

    <CookieBanner />
  </div>
</template>

<script setup>
import { ref, provide } from 'vue'
import { useRoute } from 'vue-router'
import { RouterLink, RouterView } from 'vue-router'
import { Icon } from '@iconify/vue'
import LanguageSwitcher from './components/LanguageSwitcher.vue'
import ThemeSwitcher from './components/ThemeSwitcher.vue'
import ChatBot from './components/ChatBot/ChatBot.vue'
import HalftoneBackground from './components/HalftoneBackground.vue'
import CookieBanner from './components/CookieBanner.vue'
import PageCurtain from './components/PageCurtain.vue'
import { useLocalePath } from './composables/useLocalePath'
import { openConsentBanner } from './utils/consent'

const route = useRoute()
const localePath = useLocalePath()
const isDark = ref(true)
// Estado del tema para componentes hijos (ChatBot)
provide('isDark', isDark)
const isMenuOpen = ref(false)
// Telón entre páginas: lo usa la isla de la portada. Tapado no hace falta el fundido de salida.
const curtain = ref(null)
provide('passThrough', (...args) => curtain.value.pass(...args))

const navItems = [
  { route: '/', label: 'nav.home' },
  { route: '/about', label: 'nav.about' },
  { route: '/projects', label: 'nav.projects' },
  { route: '/contact', label: 'nav.contact' }
]

// Page Transition
const beforeLeave = (el) => {
  el.style.opacity = 0
  el.style.transform = 'translateY(20px)'
}

const enter = (el, done) => {
  el.style.opacity = 0
  el.style.transform = 'translateY(20px)'
  window.dispatchEvent(new Event('page-enter')) // lo espera scrollBehavior (router)
  setTimeout(done, 0)
}

const afterEnter = (el) => {
  el.style.opacity = 1
  el.style.transform = 'translateY(0)'
  el.style.transition = 'all 0.3s ease-in-out'
}

const isPulsing = ref(false)

const pulseHeart = () => {
  isPulsing.value = true
  setTimeout(() => {
    isPulsing.value = false
  }, 1000)
}
</script>

<style>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.5s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@keyframes heartbeat {
  0% { transform: scale(1); }
  50% { transform: scale(1.3); }
  100% { transform: scale(1); }
}

.heart-pulse {
  animation: heartbeat 1s ease-in-out;
}

/* Aviso de mensaje nuevo del chatbot */
.animate-pulse {
  animation: pulse 5s infinite ease-in-out;
}

@keyframes pulse {
  0% { transform: scale(1) rotate(0deg); opacity: 1; }
  50% { transform: scale(1.2) rotate(2deg); opacity: 0.8; }
  100% { transform: scale(1) rotate(0deg); opacity: 1; }
}
</style>
