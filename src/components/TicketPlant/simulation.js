// Simulación de la planta de entradas. Sin DOM ni three.js: la escena solo lee este estado,
// así la lógica se puede ejecutar y comprobar en Node.

/** Posición de cada estación en la cinta (eje X de la escena). */
export const STATIONS = { checkout: -6, payment: -0.5, issue: 5.5 }
export const BELT = { start: -9.2, end: 9.2 }

const SPEED = 1.9 // unidades por segundo en la cinta
const SPAWN_EVERY = 5.5
const CHECKOUT_TIME = 1.2
const PAYMENT_TIME = 1.6
const ISSUE_TIME = 1.1
// El aviso del banco tarda más que el pedido en llegar a la emisión: así se ve la espera.
export const NOTIFICATION_TIME = 3.8
const REJECT_TIME = 1.1
export const DROP_TIME = 0.45 // caída de la entrada a la bandeja
const MAX_STEP = 0.05

/** @param {(type: string, data: object) => void} onEvent */
export function createSimulation(onEvent = () => {}) {
  const orders = []
  const notifications = []
  const processed = new Set() // clave de idempotencia: pedidos cuyo aviso ya se atendió
  const counters = { orders: 0, paid: 0, issued: 0, blocked: 0, delivered: 0 }
  let nextId = 1041
  let nextNotification = 1
  let untilSpawn = 0.4
  let duplicateArmed = false

  const notify = (orderId, duplicate) => {
    notifications.push({ key: nextNotification++, orderId, duplicate, t: 0, status: 'flying' })
    onEvent(duplicate ? 'duplicate_sent' : 'notification_sent', { id: orderId })
  }

  const receive = (notification) => {
    const { orderId } = notification
    if (processed.has(orderId)) {
      notification.status = 'rejected'
      notification.t = 0
      counters.blocked++
      onEvent('duplicate_blocked', { id: orderId })
      return
    }
    processed.add(orderId)
    notification.status = 'done'
    counters.paid++
    onEvent('paid', { id: orderId })
  }

  const advance = (order, target, next, dt, brake = true) => {
    // Frena al llegar a la estación en vez de pararse en seco.
    const factor = brake ? Math.min(1, Math.max(0.25, (target - order.x) / 0.5)) : 1
    order.x = Math.min(target, order.x + SPEED * factor * dt)
    if (order.x >= target) {
      order.stage = next
      order.t = 0
    }
  }

  const stepOrder = (order, dt) => {
    order.t += dt
    switch (order.stage) {
      case 'toCheckout':
        advance(order, STATIONS.checkout, 'checkout', dt)
        break
      case 'checkout':
        if (order.t >= CHECKOUT_TIME) {
          order.stage = 'toPayment'
          onEvent('signed', { id: order.id })
        }
        break
      case 'toPayment':
        advance(order, STATIONS.payment, 'payment', dt)
        break
      case 'payment':
        if (order.t >= PAYMENT_TIME) {
          order.stage = 'toIssue'
          notify(order.id, false)
          if (duplicateArmed) {
            duplicateArmed = false
            order.duplicateIn = 0.9
          }
        }
        break
      case 'toIssue':
        advance(order, STATIONS.issue, 'waiting', dt)
        break
      case 'waiting':
        if (processed.has(order.id)) {
          order.stage = 'issuing'
          order.t = 0
        }
        break
      case 'issuing':
        if (order.t >= ISSUE_TIME) {
          order.stage = 'toEnd'
          order.t = 0
          order.ticket = true
          counters.issued++
          onEvent('issued', { id: order.id })
        }
        break
      case 'toEnd':
        advance(order, BELT.end, 'dropping', dt, false)
        break
      case 'dropping':
        if (order.t >= DROP_TIME) {
          order.stage = 'done'
          counters.delivered++
        }
        break
    }
    if (order.duplicateIn > 0) {
      order.duplicateIn -= dt
      if (order.duplicateIn <= 0) notify(order.id, true)
    }
  }

  const step = (dt) => {
    untilSpawn -= dt
    if (untilSpawn <= 0) {
      untilSpawn += SPAWN_EVERY
      counters.orders++
      orders.push({ id: ++nextId, x: BELT.start, stage: 'toCheckout', t: 0, ticket: false, duplicateIn: 0 })
      onEvent('created', { id: nextId })
    }

    orders.forEach((order) => stepOrder(order, dt))
    for (const n of notifications) {
      n.t += dt
      if (n.status === 'flying' && n.t >= NOTIFICATION_TIME) receive(n)
      else if (n.status === 'rejected' && n.t >= REJECT_TIME) n.status = 'done'
    }

    for (let i = orders.length - 1; i >= 0; i--) if (orders[i].stage === 'done') orders.splice(i, 1)
    for (let i = notifications.length - 1; i >= 0; i--) if (notifications[i].status === 'done') notifications.splice(i, 1)
  }

  return {
    orders,
    notifications,
    counters,

    /** Avanza la simulación `dt` segundos en pasos cortos (un parón del navegador no salta estaciones). */
    update(dt) {
      let left = Math.min(dt, 0.25)
      while (left > 0) {
        step(Math.min(left, MAX_STEP))
        left -= MAX_STEP
      }
    },

    /**
     * Avería: el banco repite el aviso de un pedido ya cobrado. Si no hay ninguno en la planta,
     * queda armada para el siguiente cobro.
     */
    duplicateNotification() {
      const last = [...orders].reverse().find((o) => ['toIssue', 'waiting', 'issuing', 'toEnd'].includes(o.stage))
      if (last) notify(last.id, true)
      else duplicateArmed = true
    },

    get duplicatePending() {
      return (
        duplicateArmed ||
        orders.some((o) => o.duplicateIn > 0) ||
        notifications.some((n) => n.duplicate && n.status === 'flying')
      )
    }
  }
}
