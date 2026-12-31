// Reglas de la sala, sin three.js ni temporizadores: cada función cambia el estado y devuelve qué ha pasado.

export const MIN_SIZE = 2
export const MAX_SIZE = 16
export const QUEUE_LIMIT = 3 // grupos que caben en la puerta de la maqueta

const DEPOSIT_FREE_SIZE = 9
const DEPOSIT_PER_PERSON = 10

// Plazas de cada mesa. La mayor admite MAX_SIZE: ningún grupo puede quedarse sin mesa posible.
const SEATS = [4, 6, 6, 4, 8, 12, 16]
// Personas ya sentadas al empezar (0 = libre): quedan libres una mesa pequeña, una mediana y la grande.
const SEATED_AT_START = [3, 5, 0, 0, 7, 11, 0]

export const depositFor = (size) => (size > DEPOSIT_FREE_SIZE ? size * DEPOSIT_PER_PERSON : 0)

export function createRoom() {
  let id = 0
  const tables = SEATS.map((seats, i) => ({
    number: i + 1,
    seats,
    group: SEATED_AT_START[i] ? { id: ++id, size: SEATED_AT_START[i], attending: true } : null
  }))
  return { tables, queue: [], lastId: id }
}

/** Mesa libre más pequeña en la que cabe el grupo. */
const findTable = (room, size) =>
  room.tables.filter((table) => !table.group && table.seats >= size).sort((a, b) => a.seats - b.seats)[0]

/** Reserva: mesa si la hay y, si no, lista de espera. */
export function book(room, size) {
  // No hace falta mirar la cola: si alguien de la lista cupiera en esta mesa, ya la tendría (ver `cancel`).
  const table = findTable(room, size)
  if (!table && room.queue.length >= QUEUE_LIMIT) return { type: 'queueFull', limit: QUEUE_LIMIT }

  const group = { id: ++room.lastId, size, attending: false }
  if (table) {
    table.group = group
    const deposit = depositFor(size)
    return { type: deposit ? 'bookedDeposit' : 'booked', table: table.number, size, deposit }
  }
  room.queue.push(group)
  return { type: 'waitlisted', size, position: room.queue.length }
}

/** Libera una mesa y se la asigna al primero de la lista que quepa, si lo hay. */
function release(room, table) {
  table.group = null
  const next = room.queue.findIndex((group) => group.size <= table.seats)
  if (next < 0) return null
  const [group] = room.queue.splice(next, 1)
  // Quien llega desde la lista debe confirmar 24 horas antes (ver `expire`)
  group.mustConfirm = true
  table.group = group
  return group
}

/** Cancela una mesa; null si ya estaba libre. */
export function cancel(room, number) {
  const table = room.tables[number - 1]
  if (!table.group) return null
  const next = release(room, table)
  if (next) return { type: 'promoted', table: number, size: next.size }
  return { type: room.queue.length ? 'cancelledNoFit' : 'cancelled', table: number }
}

/** Vence el plazo de una mesa asignada desde la lista sin que el grupo la confirme: se libera de nuevo. */
export function expire(room, table) {
  const next = release(room, table)
  return next ? { type: 'expiredPromoted', table: table.number, size: next.size } : { type: 'expired', table: table.number }
}

/** Mesa del último grupo sentado que aún no ha confirmado su asistencia. */
export const pendingTable = (room) =>
  room.tables.filter((table) => table.group && !table.group.attending).sort((a, b) => b.group.id - a.group.id)[0]

export function attend(table) {
  table.group.attending = true
  return { type: 'attending', table: table.number }
}
