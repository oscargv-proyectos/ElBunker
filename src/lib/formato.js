// Utilidades de fechas (meses 'YYYY-MM', días 'YYYY-MM-DD') e importes en céntimos.

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
  'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const pad = (n) => String(n).padStart(2, '0')

export function hoy() {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
export const mesActual = () => hoy().slice(0, 7)

export const mesIdx = (mes) => {
  const [y, m] = mes.split('-').map(Number)
  return y * 12 + (m - 1)
}
export const idxMes = (i) => `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`
export const sumarMeses = (mes, n) => idxMes(mesIdx(mes) + n)
export const mesDe = (fecha) => fecha.slice(0, 7)

export function finDeMes(mes) {
  const [y, m] = mes.split('-').map(Number)
  const ultimo = new Date(y, m, 0).getDate()
  return `${mes}-${pad(ultimo)}`
}

export function nombreMes(mes, corto = false) {
  const [y, m] = mes.split('-').map(Number)
  const n = MESES[m - 1]
  return corto ? `${n.slice(0, 3)} ${String(y).slice(2)}` : `${n.charAt(0).toUpperCase()}${n.slice(1)} ${y}`
}

export function fechaCorta(fecha) {
  if (!fecha) return ''
  const [y, m, d] = fecha.split('-').map(Number)
  return `${d} ${MESES[m - 1].slice(0, 3)} ${y}`
}

export function fechaHora(valor) {
  const d = valor instanceof Date ? valor : new Date(valor)
  if (isNaN(d)) return ''
  return d.toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

// 1234.5 -> "1.234,50" (punto en los miles siempre, también con 4 cifras)
export function numero(n, decimales = 2) {
  const [ent, frac] = Math.abs(n).toFixed(decimales).split('.')
  const signo = n < 0 && Number(ent + (frac || '')) !== 0 ? '-' : ''
  return signo + ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (frac ? ',' + frac : '')
}
export const euros = (cent) => `${numero((cent || 0) / 100)} €`

// "12,5" / "12.50" / "1.234,56" -> céntimos (entero). Devuelve null si no es válido.
export function aCentimos(texto) {
  if (texto === null || texto === undefined) return null
  let t = String(texto).trim().replace(/€/g, '').replace(/\s/g, '')
  if (!t) return null
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  const n = Number(t)
  if (!isFinite(n)) return null
  return Math.round(n * 100)
}
export const aTexto = (cent) => (cent === null || cent === undefined ? '' : (cent / 100).toFixed(2).replace('.', ','))

export const nuevoId = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, '').slice(0, 20)

export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

// "dic 2026"
export function mesCorto(mes) {
  const [y, m] = mes.split('-').map(Number)
  return `${MESES[m - 1].slice(0, 3)} ${y}`
}
// Los pagos de socio se muestran solo con mes y año; el resto, con día
export const fechaMovimiento = (m) => (m.tipo === 'pago' ? mesCorto(mesDe(m.fecha)) : fechaCorta(m.fecha))

// Fecha interna de un pago a partir del mes elegido: el mes en curso guarda el día de hoy
// (para cuadrar con el recuento de caja) y los meses pasados, el día 1.
export function fechaDePago(mes, anterior) {
  if (anterior && anterior.slice(0, 7) === mes) return anterior
  return mes === mesActual() ? hoy() : `${mes}-01`
}
