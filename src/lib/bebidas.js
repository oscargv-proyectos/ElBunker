// Bebidas: existencias, recuentos (inventario + bote) y estadísticas.
// - Compra: un gasto de la categoría «Bebidas» con líneas { id, uds, coste }.
// - Recuento: se cuentan las unidades que quedan y el dinero del bote.
//   Vendidas = (lo que había en el recuento anterior + lo comprado desde entonces) − lo que queda.
//   Dinero esperado = vendidas × precio de venta. La diferencia con el bote dice si sobra o falta.
import { hoy } from './formato.js'

export const CAT_VENTA = 'cat-bebidas'
export const CAT_COMPRA = 'cat-compra-bebida'

export const HABITUALES = [
  ['Cerveza', 100], ['Cerveza sin alcohol', 100], ['Coca-Cola', 100], ['Coca-Cola Zero', 100],
  ['Fanta naranja', 100], ['Fanta limón', 100], ['Aquarius', 100], ['Nestea', 100], ['Agua', 50]
]

const vivos = (l) => (l || []).filter((x) => !x.borrado)

export function crearBebidas(datos, calc) {
  const bebidas = vivos(datos.bebidas).sort((a, b) => Number(b.activa) - Number(a.activa) || (a.orden || 0) - (b.orden || 0) || a.nombre.localeCompare(b.nombre, 'es'))
  const recuentos = vivos(datos.recuentos).sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.momento || 0) - (b.momento || 0))
  const compras = calc.movs.filter((m) => m.tipo === 'gasto' && Array.isArray(m.bebidas) && m.bebidas.length)
  const porId = new Map(bebidas.map((b) => [b.id, b]))

  // Recuento de referencia para una fecha: el último hecho ese día o antes
  const baseEn = (fecha, excluirId) => [...recuentos].reverse().find((r) => r.fecha <= fecha && r.id !== excluirId) || null

  // Unidades que debería haber en una fecha
  function esperadoEn(fecha = hoy(), excluirId) {
    const base = baseEn(fecha, excluirId)
    const stock = {}
    for (const b of bebidas) stock[b.id] = 0
    if (base) for (const l of base.lineas) stock[l.id] = l.contado
    for (const c of compras) {
      // las compras del mismo día que el recuento base cuentan si se apuntaron después
      const antesDeBase = base && (c.fecha < base.fecha || (c.fecha === base.fecha && (c.momento || 0) <= (base.momento || 0)))
      if (antesDeBase || c.fecha > fecha) continue
      for (const l of c.bebidas) stock[l.id] = (stock[l.id] || 0) + (l.uds || 0)
    }
    return { base, stock }
  }

  // Coste medio por unidad (todas las compras)
  const costes = {}
  for (const c of compras) for (const l of c.bebidas) {
    if (!l.uds) continue
    costes[l.id] = costes[l.id] || { uds: 0, coste: 0 }
    costes[l.id].uds += l.uds
    costes[l.id].coste += l.coste || 0
  }
  const costeMedio = (id) => (costes[id]?.uds ? Math.round(costes[id].coste / costes[id].uds) : null)

  // Calcula un recuento a partir de lo contado
  function calcularRecuento(fecha, contados, dinero, excluirId) {
    const { base, stock } = esperadoEn(fecha, excluirId)
    const ids = new Set([...Object.keys(stock), ...Object.keys(contados)])
    const lineas = []
    for (const id of ids) {
      const b = porId.get(id)
      if (!b) continue
      const esperado = stock[id] || 0
      const contado = contados[id] ?? esperado
      if (!b.activa && !esperado && !contado) continue
      const vendidas = esperado - contado
      lineas.push({ id, nombre: b.nombre, precio: b.precioVenta, esperado, contado, vendidas })
    }
    const inicial = !base
    const esperadoDinero = inicial ? 0 : lineas.reduce((s, l) => s + Math.max(0, l.vendidas) * l.precio, 0)
    const raras = lineas.filter((l) => l.vendidas < 0)
    return {
      inicial, base, lineas, raras,
      vendidas: lineas.reduce((s, l) => s + Math.max(0, l.vendidas), 0),
      esperadoDinero,
      dinero: dinero || 0,
      diferencia: inicial ? 0 : (dinero || 0) - esperadoDinero
    }
  }

  // Estadísticas entre dos fechas (incluidas); null = sin límite
  function estadisticas(desde, hasta) {
    const dentro = (f) => (!desde || f >= desde) && (!hasta || f <= hasta)
    const porBebida = {}
    const fila = (id) => (porBebida[id] = porBebida[id] || { id, nombre: porId.get(id)?.nombre || '¿?', vendidas: 0, ventas: 0, compradas: 0, gastado: 0 })
    let ventas = 0, esperado = 0, diferencia = 0, nRecuentos = 0
    for (const r of recuentos) {
      if (r.inicial || !dentro(r.fecha)) continue
      nRecuentos++
      ventas += r.dinero || 0
      esperado += r.esperadoDinero || 0
      diferencia += r.diferencia || 0
      for (const l of r.lineas) {
        if (l.vendidas <= 0) continue
        const f = fila(l.id)
        f.vendidas += l.vendidas
        f.ventas += l.vendidas * l.precio
      }
    }
    let gastado = 0
    for (const c of compras) {
      if (!dentro(c.fecha)) continue
      gastado += calc.importeMov(c)
      for (const l of c.bebidas) { const f = fila(l.id); f.compradas += l.uds || 0; f.gastado += l.coste || 0 }
    }
    const filas = Object.values(porBebida).map((f) => {
      const cm = costeMedio(f.id)
      return { ...f, costeMedio: cm, ganancia: cm === null ? null : f.ventas - f.vendidas * cm }
    }).sort((a, b) => b.vendidas - a.vendidas || b.compradas - a.compradas)
    const gananciaEstimada = filas.reduce((s, f) => s + (f.ganancia || 0), 0)
    return {
      filas, ventas, esperado, diferencia, gastado, nRecuentos,
      vendidas: filas.reduce((s, f) => s + f.vendidas, 0),
      gananciaEstimada,
      sinCoste: filas.some((f) => f.vendidas > 0 && f.costeMedio === null)
    }
  }

  return { bebidas, recuentos, compras, porId, esperadoEn, costeMedio, calcularRecuento, estadisticas, ultimo: recuentos[recuentos.length - 1] || null }
}
