// Copias de seguridad (Excel + JSON), restauración y conversión de la importación.
import { COLECCIONES, COLECCIONES_OPCIONALES, CATEGORIAS_BASE } from '../backend/comun.js'
import { nuevoId, hoy, mesActual, nombreMes } from './formato.js'
import { crearCalculo, textoEstado } from './calculo.js'
import { crearBebidas } from './bebidas.js'

const VERSION = 1

const sinSellos = (x) => { const r = { ...x }; delete r.actualizadoEn; delete r.epoca; return r }

export function datosParaCopia(datos) {
  const out = { app: 'El Bunker', version: VERSION, fecha: new Date().toISOString() }
  for (const c of COLECCIONES) out[c] = (datos[c] || []).map(sinSellos)
  const cfg = { ...(datos.config || {}) }
  delete cfg.epoca; delete cfg.actualizadoEn
  out.config = cfg
  return out
}

export function validarCopia(obj) {
  if (!obj || obj.app !== 'El Bunker' || !obj.version) throw new Error('Este archivo no es una copia de El Bunker')
  // copias antiguas: las «cosas por revisar» pasan al tablón como dudas
  if (!Array.isArray(obj.tablon) && Array.isArray(obj.pendientes)) {
    obj.tablon = obj.pendientes.map((p) => ({ id: p.id, tipo: 'duda', titulo: (p.texto || 'Duda').slice(0, 80), texto: p.texto || '', fecha: Date.now(), autor: p.origen || '', fijado: false, resuelto: !!p.resuelto, respuesta: p.respuesta || '', borrado: !!p.borrado }))
  }
  for (const c of COLECCIONES) {
    if (!Array.isArray(obj[c]) && COLECCIONES_OPCIONALES.includes(c)) obj[c] = []
    if (!Array.isArray(obj[c])) throw new Error(`A la copia le falta «${c}»`)
  }
  for (const c of COLECCIONES) for (const x of obj[c]) if (!x.id) throw new Error(`Hay un elemento sin id en «${c}»`)
  return obj
}

const nombreArchivo = (ext) => `el-bunker-copia-${hoy()}.${ext}`

export function blobJSON(datos) {
  return new Blob([JSON.stringify(datosParaCopia(datos), null, 2)], { type: 'application/json' })
}

export async function blobExcel(datos) {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  wb.creator = 'El Bunker'
  const calc = crearCalculo(datos)
  const cat = (id) => (datos.categorias.find((c) => c.id === id) || {}).nombre || ''
  const soc = (id) => (datos.socios.find((s) => s.id === id) || {}).nombre || ''
  const eur = '#,##0.00 €'
  const cabecera = (ws) => {
    ws.getRow(1).font = { bold: true, color: { argb: 'FF141413' } }
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2A516' } }
    ws.views = [{ state: 'frozen', ySplit: 1 }]
  }

  const wsS = wb.addWorksheet('Socios')
  wsS.columns = [
    { header: 'Socio', key: 'n', width: 22 }, { header: 'Alta', key: 'a', width: 10 }, { header: 'Baja', key: 'b', width: 10 },
    { header: 'Pagado', key: 'p', width: 12, style: { numFmt: eur } }, { header: 'Cuotas', key: 'd', width: 12, style: { numFmt: eur } },
    { header: 'Saldo', key: 's', width: 12, style: { numFmt: eur } }, { header: 'Estado', key: 'e', width: 26 }, { header: 'Pagado hasta', key: 'h', width: 14 }
  ]
  for (const s of calc.socios) {
    const e = calc.estadoSocio(s)
    wsS.addRow({ n: s.nombre, a: calc.altaDe(s), b: calc.bajaDe(s) || '', p: e.pagado / 100, d: e.devengado / 100, s: e.saldo / 100, e: textoEstado(e), h: e.reparto.pagadoHasta || '' })
  }
  cabecera(wsS)

  const wsM = wb.addWorksheet('Movimientos')
  wsM.columns = [
    { header: 'Fecha', key: 'f', width: 12 }, { header: 'Tipo', key: 't', width: 10 }, { header: 'Importe', key: 'i', width: 12, style: { numFmt: eur } },
    { header: 'Socio', key: 's', width: 18 }, { header: 'Categoría', key: 'c', width: 18 }, { header: 'Cuota de', key: 'q', width: 10 },
    { header: 'Nota', key: 'n', width: 50 }, { header: 'Por revisar', key: 'r', width: 40 }, { header: 'Id', key: 'id', width: 22 }
  ]
  for (const m of calc.movs) {
    wsM.addRow({ f: m.tipo === 'pago' ? m.fecha.slice(0, 7) : m.fecha, t: m.tipo, i: calc.importeMov(m) / 100 * (m.tipo === 'gasto' ? -1 : 1), s: soc(m.socioId), c: cat(m.categoriaId), q: m.cuotaDe || '', n: m.nota || '', r: m.revisar ? (m.notaRevision || 'Sí') : '', id: m.id })
  }
  cabecera(wsM)

  const wsR = wb.addWorksheet('Resumen mensual')
  wsR.columns = [
    { header: 'Mes', key: 'm', width: 16 }, { header: 'Ingresos', key: 'i', width: 12, style: { numFmt: eur } },
    { header: 'Gastos', key: 'g', width: 12, style: { numFmt: eur } }, { header: 'Resultado', key: 'r', width: 12, style: { numFmt: eur } },
    { header: 'Caja al cierre', key: 'c', width: 14, style: { numFmt: eur } }
  ]
  for (const mes of calc.mesesConDatos().slice().reverse()) {
    const r = calc.resumenMes(mes)
    wsR.addRow({ m: nombreMes(mes), i: r.ingresos / 100, g: r.gastos / 100, r: r.resultado / 100, c: r.cajaCierre / 100 })
  }
  cabecera(wsR)

  const wsC = wb.addWorksheet('Cuotas')
  wsC.columns = [{ header: 'Desde', key: 'd', width: 10 }, { header: 'Importe', key: 'i', width: 12, style: { numFmt: eur } }]
  calc.cuotas.forEach((c) => wsC.addRow({ d: c.desde, i: c.importe / 100 }))
  cabecera(wsC)

  const wsF = wb.addWorksheet('Gastos fijos')
  wsF.columns = [{ header: 'Gasto', key: 'n', width: 24 }, { header: 'Desde', key: 'd', width: 10 }, { header: 'Hasta', key: 'h', width: 10 }, { header: 'Importe desde', key: 'x', width: 14 }, { header: 'Importe', key: 'i', width: 12, style: { numFmt: eur } }]
  calc.fijos.forEach((f) => (f.importes || []).forEach((i) => wsF.addRow({ n: f.nombre, d: f.desde, h: f.hasta || '', x: i.desde, i: i.importe / 100 })))
  cabecera(wsF)

  const bb = crearBebidas(datos, calc)
  const { stock } = bb.esperadoEn()
  const wsB = wb.addWorksheet('Bebidas')
  wsB.columns = [{ header: 'Bebida', key: 'n', width: 22 }, { header: 'Precio venta', key: 'p', width: 12, style: { numFmt: eur } }, { header: 'Coste medio', key: 'c', width: 12, style: { numFmt: eur } }, { header: 'Inventario esperado', key: 's', width: 18 }, { header: 'En venta', key: 'a', width: 10 }]
  bb.bebidas.forEach((b) => wsB.addRow({ n: b.nombre, p: b.precioVenta / 100, c: bb.costeMedio(b.id) === null ? '' : bb.costeMedio(b.id) / 100, s: stock[b.id] || 0, a: b.activa ? 'Sí' : 'No' }))
  cabecera(wsB)

  const wsK = wb.addWorksheet('Recuentos')
  wsK.columns = [{ header: 'Fecha', key: 'f', width: 12 }, { header: 'Bebida', key: 'b', width: 22 }, { header: 'Había', key: 'h', width: 8 }, { header: 'Quedan', key: 'q', width: 8 }, { header: 'Vendidas', key: 'v', width: 9 }, { header: 'Bote esperado', key: 'e', width: 14, style: { numFmt: eur } }, { header: 'Bote contado', key: 'd', width: 14, style: { numFmt: eur } }, { header: 'Diferencia', key: 'x', width: 12, style: { numFmt: eur } }]
  for (const r of bb.recuentos) {
    r.lineas.forEach((l, i) => wsK.addRow({ f: r.fecha, b: l.nombre, h: r.inicial ? '' : l.esperado, q: l.contado, v: r.inicial ? '' : l.vendidas, ...(i === 0 ? { e: r.esperadoDinero / 100, d: r.dinero / 100, x: r.diferencia / 100 } : {}) }))
  }
  cabecera(wsK)

  const wsP = wb.addWorksheet('Tablón')
  wsP.columns = [{ header: 'Fecha', key: 'f', width: 12 }, { header: 'Tipo', key: 'k', width: 8 }, { header: 'Título', key: 'ti', width: 40 }, { header: 'Texto', key: 't', width: 80 }, { header: 'Resuelta', key: 'r', width: 10 }, { header: 'Respuesta', key: 'a', width: 40 }]
  ;(datos.tablon || []).filter((p) => !p.borrado).sort((a, b) => (b.fecha || 0) - (a.fecha || 0)).forEach((p) => wsP.addRow({ f: p.fecha ? new Date(p.fecha).toLocaleDateString('es-ES') : '', k: p.tipo, ti: p.titulo, t: p.texto, r: p.tipo === 'duda' ? (p.resuelto ? 'Sí' : 'No') : '', a: p.respuesta || '' }))
  cabecera(wsP)

  const buf = await wb.xlsx.writeBuffer()
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

// Comparte (móvil) o descarga los archivos
export async function compartirODescargar(archivos) {
  const files = archivos.map((a) => new File([a.blob], a.nombre, { type: a.blob.type }))
  if (navigator.canShare && navigator.canShare({ files })) {
    try {
      await navigator.share({ files, title: 'Copia de El Bunker' })
      return 'compartido'
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelado'
    }
  }
  for (const f of files) {
    const url = URL.createObjectURL(f)
    const a = document.createElement('a')
    a.href = url; a.download = f.name
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
  }
  return 'descargado'
}

export async function generarCopia(datos) {
  return [
    { nombre: nombreArchivo('xlsx'), blob: await blobExcel(datos) },
    { nombre: nombreArchivo('json'), blob: blobJSON(datos) }
  ]
}

// Convierte el resultado de leer el Excel en datos de la app
export function construirImportacion(res, cuotasIntro, datosActuales) {
  const categorias = [...(datosActuales.categorias || []).filter((c) => !c.borrado).map(sinSellos)]
  for (const b of CATEGORIAS_BASE) if (!categorias.some((c) => c.id === b.id)) categorias.push({ ...b })
  const catId = (nombre, tipo) => {
    let c = categorias.find((x) => x.nombre.toLowerCase() === nombre.toLowerCase() && x.tipo === tipo)
    if (!c) {
      c = { id: nuevoId(), nombre, tipo, activa: true, orden: 5 }
      categorias.push(c)
    }
    return c.id
  }
  const socios = res.socios.map((s) => ({ id: nuevoId(), clave: s.clave, nombre: s.nombre, nota: '', periodos: [{ alta: s.alta, baja: null }] }))
  const idSocio = Object.fromEntries(socios.map((s) => [s.clave, s.id]))
  socios.forEach((s) => delete s.clave)
  const base = { nota: '', socioId: null, categoriaId: null, cuotaDe: null, revisar: false, notaRevision: '' }
  const movimientos = [
    ...res.pagos.map((p) => ({ ...base, id: nuevoId(), tipo: 'pago', fecha: p.fecha, importe: p.importe, cuotaDe: p.cuotaDe, socioId: idSocio[p.socio], nota: p.nota, revisar: !!p.revisar })),
    ...res.ingresos.map((i) => ({ ...base, id: nuevoId(), tipo: 'ingreso', fecha: i.fecha, importe: i.importe, categoriaId: catId(i.categoria, 'ingreso'), nota: i.nota, revisar: !!i.revisar, notaRevision: i.notaRevision || '' })),
    ...res.gastos.map((g) => ({ ...base, id: nuevoId(), tipo: 'gasto', fecha: g.fecha, importe: g.importe, categoriaId: catId(g.categoria, 'gasto'), nota: g.nota, revisar: !!g.revisar, notaRevision: g.notaRevision || '' }))
  ]
  const gastosFijos = res.fijos.map((f) => ({
    id: nuevoId(), nombre: f.nombre, categoriaId: catId(f.categoria, 'gasto'), desde: f.desde || mesActual(), hasta: null,
    importes: [{ importe: f.importe, desde: f.desde || mesActual() }]
  }))
  // Las dudas del Excel van al tablón; los avisos que ya hubiera se conservan
  const ahora = Date.now()
  const tablon = [
    ...(datosActuales.tablon || []).filter((t) => !t.borrado && t.tipo === 'aviso').map(sinSellos),
    ...res.pendientes.map((p, i) => ({ id: nuevoId(), tipo: 'duda', titulo: p.titulo || 'Duda del Excel', texto: p.texto, fecha: ahora - i, autor: 'Importación del Excel', fijado: false, resuelto: false, respuesta: '' }))
  ]
  const cuotas = cuotasIntro.map((c) => ({ id: nuevoId(), importe: c.importe, desde: c.desde }))
  const config = { ...(datosActuales.config || {}), saldoInicial: null }
  delete config.epoca; delete config.actualizadoEn
  // las bebidas no vienen del Excel: se conservan las que ya hubiera
  const bebidas = (datosActuales.bebidas || []).filter((b) => !b.borrado).map(sinSellos)
  return { socios, movimientos, cuotas, categorias, gastosFijos, tablon, bebidas, recuentos: [], config }
}
