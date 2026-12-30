import Home from '../views/Home.vue'
import About from '../views/About.vue'
import Projects from '../views/Projects.vue'
import ProjectDetail from '../views/ProjectDetail.vue'
import Contact from '../views/Contact.vue'

export const DEFAULT_LOCALE = 'es'
export const LOCALES = ['es', 'en']

// Rutas base (en español, sin prefijo). El inglés vive bajo /en/...
const baseRoutes = [
  { path: '/', name: 'Home', component: Home },
  { path: '/about', name: 'About', component: About },
  { path: '/projects', name: 'Projects', component: Projects },
  { path: '/projects/:id', name: 'ProjectDetail', component: ProjectDetail },
  { path: '/contact', name: 'Contact', component: Contact }
]

/**
 * Posición al navegar: arriba en una página nueva y donde estaba al volver atrás.
 * App.vue avisa con `page-enter` cuando la página nueva sustituye a la anterior: antes, el salto se
 * vería en la que se va y la nueva aún no tendría altura para recuperar la posición.
 */
export async function scrollBehavior(to, from, savedPosition) {
  const position = { top: 0, left: 0, ...savedPosition, behavior: 'instant' }
  if (!from.matched.length) return savedPosition ? position : false
  // Cambio de idioma: es la misma página, no se mueve
  if (localizePath(to.path, DEFAULT_LOCALE) === localizePath(from.path, DEFAULT_LOCALE)) return false

  // De un proyecto a otro se reutiliza el componente y no hay transición que esperar
  const componentOf = (route) => route.matched[0]?.components.default
  if (componentOf(to) !== componentOf(from)) {
    await new Promise((resolve) => {
      window.addEventListener('page-enter', resolve, { once: true })
      setTimeout(resolve, 1500) // por si la transición se interrumpe
    })
  }
  return position
}

/** Devuelve la ruta equivalente en el idioma indicado. */
export function localizePath(path, locale) {
  const clean = path.replace(/^\/en(?=\/|$)/, '') || '/'
  if (locale === DEFAULT_LOCALE) return clean
  return clean === '/' ? `/${locale}` : `/${locale}${clean}`
}

export const routes = [
  ...baseRoutes.map((r) => ({ ...r, meta: { lang: 'es' } })),
  ...baseRoutes.map((r) => ({
    path: localizePath(r.path, 'en'),
    name: `${r.name}En`,
    component: r.component,
    meta: { lang: 'en' }
  })),
  { path: '/home', redirect: '/' },
  { path: '/:pathMatch(.*)*', name: 'NotFound', redirect: '/' }
]
