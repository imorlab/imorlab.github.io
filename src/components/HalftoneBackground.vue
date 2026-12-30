<template>
  <!-- Fondo de toda la web. Los degradados bastan por sí solos: sin JS o sin WebGL no se dibujan los puntos. -->
  <div class="glow fixed inset-0 overflow-hidden" aria-hidden="true">
    <canvas ref="canvasRef" class="absolute inset-0 w-full h-full"></canvas>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

const canvasRef = ref(null)
let stop

// WebGL directo: un solo rectángulo no justifica cargar three.js en todas las páginas.
const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }'
const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform vec2 cursor;
uniform float energy, time, scroll, scale, strength;
uniform vec3 ink, warm;
const float CELL = 18.0;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / scale;
  // La trama acompaña al scroll a otra velocidad, como una lámina detrás de la página
  vec2 grid = px + vec2(0.0, scroll * 0.25);
  // Filas alternas desplazadas, como en imprenta
  float row = floor(grid.y / CELL);
  grid.x += mod(row, 2.0) * CELL * 0.5;
  vec2 cell = floor(grid / CELL);
  vec2 center = (cell + 0.5) * CELL;
  vec2 at = center - vec2(mod(cell.y, 2.0) * CELL * 0.5, scroll * 0.25);

  float field = noise(center * 0.0032 + vec2(time * 0.05, -time * 0.03));
  field = 0.65 * field + 0.35 * noise(center * 0.009 - time * 0.04);
  float ground = smoothstep(0.42, 0.85, field);

  // Alrededor del cursor los puntos crecen, con una onda que se aleja
  float away = distance(at, cursor);
  float near = exp(-away * away / 26000.0) * energy;
  float wave = near * (0.75 + 0.25 * sin(away * 0.05 - time * 4.0));

  float radius = CELL * (0.05 + 0.27 * ground + 0.27 * wave);
  float dot_ = 1.0 - smoothstep(radius - 0.7, radius + 0.7, distance(grid, center));
  float alpha = dot_ * strength * (0.35 + 0.65 * ground + wave);
  vec3 color = mix(ink, warm, clamp(wave * 1.1, 0.0, 1.0));
  gl_FragColor = vec4(color * alpha, alpha);
}`

function create(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' })
  if (!gl) return null
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const corner = gl.getAttribLocation(program, 'p')
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
  const at = (name) => gl.getUniformLocation(program, name)
  const uniforms = Object.fromEntries(['size', 'cursor', 'energy', 'time', 'scroll', 'scale', 'strength', 'ink', 'warm'].map((n) => [n, at(n)]))

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // En táctil no hay bucle: solo se redibuja al hacer scroll, para no gastar batería.
  const live = !reduced && window.matchMedia('(hover: hover)').matches
  const cursor = { x: window.innerWidth / 2, y: window.innerHeight / 3, toX: 0, toY: 0, energy: 0, toEnergy: 0 }
  let frame = 0
  let last = 0
  let time = 40 // un punto de partida con la trama ya formada

  function draw() {
    gl.uniform2f(uniforms.cursor, cursor.x, cursor.y)
    gl.uniform1f(uniforms.energy, cursor.energy)
    gl.uniform1f(uniforms.time, time)
    gl.uniform1f(uniforms.scroll, reduced ? 0 : window.scrollY)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  function tick(now) {
    frame = requestAnimationFrame(tick)
    // 30 fotogramas por segundo bastan para un fondo
    if (now - last < 30) return
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    time += dt
    const ease = 1 - Math.exp(-dt * 7)
    cursor.x += (cursor.toX - cursor.x) * ease
    cursor.y += (cursor.toY - cursor.y) * ease
    cursor.energy += (cursor.toEnergy - cursor.energy) * (1 - Math.exp(-dt * 3))
    draw()
  }
  function schedule() {
    cancelAnimationFrame(frame)
    if (live && !document.hidden) frame = requestAnimationFrame(tick)
  }
  function resize() {
    const scale = Math.min(window.devicePixelRatio, 1.5)
    canvas.width = Math.round(canvas.clientWidth * scale)
    canvas.height = Math.round(canvas.clientHeight * scale)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(uniforms.size, canvas.width, canvas.height)
    gl.uniform1f(uniforms.scale, scale)
    draw()
  }
  function applyTheme() {
    const probe = document.createElement('span')
    probe.style.transition = 'none' // main.css anima `color` en todos los elementos
    document.body.appendChild(probe)
    const rgb = (name) => {
      probe.style.color = `hsl(var(--color-${name}))`
      return getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map((n) => n / 255)
    }
    gl.uniform3f(uniforms.ink, ...rgb('accent'))
    gl.uniform3f(uniforms.warm, ...rgb('highlight'))
    probe.remove()
    gl.uniform1f(uniforms.strength, document.documentElement.classList.contains('dark') ? 0.2 : 0.13)
    draw()
  }
  const onMove = (event) => {
    if (event.pointerType === 'touch') return
    cursor.toX = event.clientX
    cursor.toY = event.clientY
    // Primera vez: aparece bajo el cursor en vez de venir desde el centro
    if (!cursor.toEnergy && cursor.energy < 0.05) Object.assign(cursor, { x: cursor.toX, y: cursor.toY })
    cursor.toEnergy = 1
  }
  const onLeave = () => (cursor.toEnergy = 0)
  const onScroll = () => {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      draw()
    })
  }

  resize()
  applyTheme()
  const themeObserver = new MutationObserver(applyTheme)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvas)
  if (live) {
    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    document.addEventListener('visibilitychange', schedule)
    schedule()
  } else if (!reduced) window.addEventListener('scroll', onScroll, { passive: true })

  return () => {
    cancelAnimationFrame(frame)
    themeObserver.disconnect()
    resizeObserver.disconnect()
    window.removeEventListener('pointermove', onMove)
    document.documentElement.removeEventListener('pointerleave', onLeave)
    document.removeEventListener('visibilitychange', schedule)
    window.removeEventListener('scroll', onScroll)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

onMounted(() => (stop = create(canvasRef.value)))
onBeforeUnmount(() => stop?.())
</script>

<style scoped>
.glow {
  background:
    radial-gradient(60vw 60vh at 100% 30%, hsl(var(--color-accent) / 0.1), transparent),
    radial-gradient(60vw 60vh at 0% 100%, hsl(var(--color-support) / 0.14), transparent),
    radial-gradient(45vw 45vh at 35% 35%, hsl(var(--color-highlight) / 0.07), transparent);
}
</style>
