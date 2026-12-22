// Lee el Excel antiguo de El Bunker y lo convierte al modelo de la app.
// Todo lo que no se puede interpretar con seguridad se marca "por revisar".
import { MESES, hoy, euros, numero } from './formato.js'

const MES_N = Object.fromEntries(MESES.map((m, i) => [m, i + 1]))
const pad = (n) => String(n).padStart(2, '0')

function valor(c) {
  const v = c?.value
  if (v === null || v === undefined) return null
  if (v instanceof Date) return v
  if (typeof v === 'object') {
    if ('formula' in v || 'sharedFormula' in v) return { formula: v.formula || v.sharedFormula, result: v.result }
    if (v.richText) return v.richText.map((t) => t.text).join('')
    if ('result' in v) return v.result
    if (v.text) return v.text
  }
  return v
}
const txt = (v) => (v === null || v === undefined || typeof v === 'object' ? '' : String(v).trim())
const sinAcentos = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const mesDeTexto = (t) => MES_N[sinAcentos(String(t || '').trim().toLowerCase())] || null
const esSi = (v) => typeof v === 'string' && v.trim().toLowerCase() === 'si'
const numeroEn = (t) => {
  const m = String(t).replace(/\./g, '').match(/(\d+(?:,\d+)?)/)
  return m ? Math.round(Number(m[1].replace(',', '.')) * 100) : null
}
const claveNombre = (n) => sinAcentos(String(n).trim().toLowerCase())
const fechaISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const formula = (v) => v && typeof v === 'object' && !(v instanceof Date) && 'formula' in v
const IGNORAR = /^(fecha revisi|cuentas realizadas|leyenda|amarillo|en amarillo)/i

export async function leerExcel(buffer) {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buffer)
  return interpretar(wb)
}

export function interpretar(wb) {
  const res = { socios: [], pagos: [], ingresos: [], gastos: [], fijos: [], pendientes: [], avisos: [], categoriasNuevas: [] }
  const socios = new Map() // clave -> { nombre, variantes:Set, meses:[] }
  const hoyISO = hoy()

  const hoja = (patron) => wb.worksheets.find((w) => patron.test(sinAcentos(w.name).toUpperCase()))
  const pendiente = (texto, origen, titulo) => res.pendientes.push({ texto, origen, titulo: titulo || 'Duda del Excel' })

  // ---------------- CUOTAS ----------------
  const wsC = hoja(/CUOTA/)
  if (!wsC) res.avisos.push('No encuentro la hoja de cuotas (CUOTAS SOCIOS)')
  else {
    const filas = []
    wsC.eachRow({ includeEmpty: true }, (row, n) => {
      const celdas = []
      row.eachCell({ includeEmpty: false }, (c, col) => celdas.push({ col, v: valor(c), ref: c.address }))
      filas[n] = celdas
    })
    const maxFila = wsC.rowCount
    const bloques = []
    for (let r = 1; r <= maxFila; r++) {
      for (const c of filas[r] || []) {
        const m = txt(c.v).match(/CUOTAS\s+SOCIOS\s+(\d{4})/i)
        if (m) {
          // la cabecera "MES" va en una de las 3 filas siguientes
          for (let h = r + 1; h <= r + 3; h++) {
            const a = (filas[h] || []).find((x) => x.col === 1)
            if (a && /^mes$/i.test(txt(a.v))) { bloques.push({ anio: Number(m[1]), titulo: r, cab: h }); break }
          }
        }
      }
    }
    const enBloque = new Set()
    bloques.forEach((b, i) => {
      const cols = new Map()
      for (const c of filas[b.cab] || []) {
        if (c.col === 1) continue
        const nombre = txt(c.v)
        if (typeof c.v === 'number' || !nombre) {
          res.avisos.push(`Columna sin nombre válido (${c.ref}: "${txt(c.v) || c.v}") en ${b.anio}: se ignora`)
          continue
        }
        if (/^(gts|donaci)/i.test(nombre)) cols.set(c.col, { especial: /^gts/i.test(nombre) ? 'GTS' : 'Donaciones' })
        else cols.set(c.col, { nombre })
      }
      b.cols = cols
      for (let r = b.cab + 1; r <= b.cab + 12; r++) {
        enBloque.add(r)
        const a = (filas[r] || []).find((x) => x.col === 1)
        const mesN = mesDeTexto(a && txt(a.v))
        if (!mesN) continue
        const mes = `${b.anio}-${pad(mesN)}`
        for (const c of filas[r] || []) {
          if (c.col === 1) continue
          const def = cols.get(c.col)
          if (!def) {
            // algo escrito a un lado de la tabla
            if (formula(c.v) && /\d/.test(c.v.formula || '')) {
              const resu = typeof c.v.result === 'number' ? c.v.result : null
              pendiente(`Cálculo sin explicar junto a ${MESES[mesN - 1]} ${b.anio} (celda ${c.ref}): ${c.v.formula}${resu !== null ? ` = ${numero(resu, Number.isInteger(resu) ? 0 : 2)}` : ''}. ¿Qué es este dinero?`, 'Excel · cuotas', `¿Qué son ${resu !== null ? `los ${euros(Math.round(resu * 100))}` : 'las cuentas'} anotados en ${MESES[mesN - 1]} de ${b.anio}?`)
            } else if (typeof c.v === 'number') {
              pendiente(`Número sin explicar junto a ${MESES[mesN - 1]} ${b.anio} (celda ${c.ref}): ${c.v}`, 'Excel · cuotas', `¿Qué es el ${c.v} anotado en ${MESES[mesN - 1]} de ${b.anio}?`)
            } else {
              const t = txt(c.v)
              if (t.length > 2 && !IGNORAR.test(t)) pendiente(`Nota junto a ${MESES[mesN - 1]} ${b.anio} (celda ${c.ref}): «${t}»`, 'Excel · cuotas', `Nota del Excel en ${MESES[mesN - 1]} de ${b.anio}`)
            }
            continue
          }
          if (def.especial) {
            const t = txt(c.v) || (typeof c.v === 'number' ? String(c.v) : '')
            const imp = typeof c.v === 'number' ? Math.round(c.v * 100) : numeroEn(t)
            if (!imp) continue
            const quien = t.replace(/[\d.,]+/, '').replace('€', '').trim()
            res.ingresos.push({
              fecha: `${mes}-01`, importe: imp, categoria: def.especial,
              nota: `${def.especial}${quien ? ': ' + quien : ''} (Excel, ${c.ref})`,
              revisar: true,
              notaRevision: `Ingreso de la columna ${def.especial} del Excel. Preguntar qué es y de quién${quien ? ` (${quien})` : ''}.`
            })
          } else if (esSi(c.v)) {
            const k = claveNombre(def.nombre)
            if (!socios.has(k)) socios.set(k, { variantes: [], meses: [] })
            socios.get(k).meses.push(mes)
          } else {
            const t = txt(c.v)
            if (t.length > 2) pendiente(`Celda ${c.ref} (${def.nombre}, ${mes}) dice «${t}»`, 'Excel · cuotas', `Nota en la cuota de ${def.nombre}`)
          }
        }
      }
      // cabeceras de nombre: también cuentan como variantes aunque no paguen
      for (const def of cols.values()) {
        if (def.nombre) {
          const k = claveNombre(def.nombre)
          if (!socios.has(k)) socios.set(k, { variantes: [], meses: [] })
          socios.get(k).variantes.push(def.nombre)
        }
      }
      b.fin = i + 1 < bloques.length ? bloques[i + 1].titulo - 1 : maxFila
    })

    // Filas fuera de los bloques: notas, saldos a favor, cálculos sueltos…
    const sueltos = []
    for (let r = 1; r <= maxFila; r++) {
      if (enBloque.has(r) || bloques.some((b) => b.cab === r)) continue
      const bloque = [...bloques].reverse().find((b) => b.cab < r) // el bloque de encima
      const celdas = filas[r] || []
      for (const c of celdas) {
        const t = txt(c.v)
        if (/CUOTAS\s+SOCIOS/i.test(t)) continue
        if (c.v instanceof Date) continue
        // "Octubre | si" sueltos fuera de un bloque
        const mesN = mesDeTexto(t)
        if (mesN) {
          const der = celdas.find((x) => x.col === c.col + 1)
          if (der && esSi(der.v)) sueltos.push({ mes: MESES[mesN - 1], ref: der.ref, col: der.col, fila: r })
          continue
        }
        if (esSi(c.v)) continue
        if (formula(c.v)) {
          const resu = typeof c.v.result === 'number' ? c.v.result : null
          if (c.v.formula && /\d/.test(c.v.formula)) {
            pendiente(`Cálculo sin explicar en la hoja de cuotas, celda ${c.ref}: ${c.v.formula}${resu !== null ? ` = ${numero(resu, Number.isInteger(resu) ? 0 : 2)}` : ''}. ¿Qué es este dinero?`, 'Excel · cuotas', resu !== null ? `¿Qué son los ${euros(Math.round(resu * 100))} de la celda ${c.ref}?` : `¿Qué es el cálculo de la celda ${c.ref}?`)
          }
          continue
        }
        if (!t || t.length <= 2 || IGNORAR.test(t)) continue
        const columna = bloque?.cols?.get(c.col)
        if (/favor/i.test(t) && numeroEn(t) && columna?.nombre) {
          const fecha = `${bloque.anio}-12-31` > hoyISO ? hoyISO : `${bloque.anio}-12-31`
          res.pagos.push({
            socio: claveNombre(columna.nombre), fecha, importe: numeroEn(t), cuotaDe: null,
            nota: `Saldo a favor anotado en el Excel (${c.ref}): «${t}»`, revisar: false
          })
        } else {
          pendiente(`Nota en el Excel (${c.ref})${columna?.nombre ? ` bajo ${columna.nombre}` : ''}: «${t}»`, 'Excel · cuotas', columna?.nombre ? `Nota del Excel junto a ${columna.nombre}` : 'Nota del Excel')
        }
      }
    }
    if (sueltos.length) {
      const fila = sueltos[0].fila
      const bloque = [...bloques].reverse().find((b) => b.cab < fila)
      const col = bloque?.cols?.get(sueltos[0].col)
      pendiente(`Pagos sueltos fuera de las tablas (${sueltos.map((s) => s.mes).join(', ')}; celdas ${sueltos.map((s) => s.ref).join(', ')}), cerca del bloque de ${bloque?.anio || '?'}${col?.nombre ? `, en la columna de ${col.nombre}` : ''}. ¿De quién son y de qué año? No se han sumado a nadie.`, 'Excel · cuotas', `¿De quién son los pagos sueltos de ${sueltos.length > 2 ? `${sueltos[0].mes} a ${sueltos[sueltos.length - 1].mes}` : sueltos.map((x) => x.mes).join(' y ')}?`)
    }

    // Socios
    for (const [k, s] of socios) {
      const variantes = s.variantes
      const mixtas = variantes.filter((v) => v !== v.toUpperCase())
      const pool = mixtas.length ? mixtas : variantes
      const cuenta = {}
      pool.forEach((v) => { cuenta[v] = (cuenta[v] || 0) + 1 })
      const nombre = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0][0]
      const meses = [...new Set(s.meses)].sort()
      if (!meses.length) { res.avisos.push(`${nombre} aparece sin ningún pago: no se crea como socio`); continue }
      res.socios.push({ clave: k, nombre, alta: meses[0], ultimoPago: meses[meses.length - 1], pagos: meses.length })
      for (const mes of meses) res.pagos.push({ socio: k, fecha: `${mes}-01`, importe: null, cuotaDe: mes, nota: 'Importado del Excel', revisar: false })
      const unicos = new Set(variantes)
      if (unicos.size > 1) res.avisos.push(`Unifico ${[...unicos].join(' / ')} como «${nombre}»`)
    }
    // los saldos a favor de alguien que no existe: pendientes
    res.pagos = res.pagos.filter((p) => {
      if (socios.has(p.socio) && res.socios.some((s) => s.clave === p.socio)) return true
      pendiente(`Saldo a favor de alguien que no encuentro: ${p.nota}`, 'Excel · cuotas', 'Saldo a favor sin socio')
      return false
    })
  }

  // ---------------- ALQUILER ----------------
  const wsL = hoja(/LOCAL/)
  if (wsL) {
    let importe = null
    const anios = []
    let pagados = 0
    wsL.eachRow((row) => row.eachCell((c) => {
      const v = valor(c)
      if (typeof v === 'number' && v >= 2000 && v <= 2100) anios.push(v)
      else if (typeof v === 'number' && v > 0 && importe === null) importe = Math.round(v * 100)
      if (typeof v === 'string' && v.trim().toLowerCase() === 'si') pagados++
    }))
    if (importe) {
      const desde = anios.length ? `${Math.min(...anios)}-01` : null
      res.fijos.push({ nombre: 'Alquiler del local', categoria: 'Alquiler', importe, desde })
      res.avisos.push(`Alquiler: ${euros(importe)}/mes desde ${desde} (${pagados} meses marcados como pagados en el Excel)`)
    }
  }

  // ---------------- OBSERVACIONES ----------------
  const wsO = hoja(/OBSERVA/)
  if (wsO) {
    let fechaRev = null
    wsO.eachRow((row) => row.eachCell((c) => { const v = valor(c); if (v instanceof Date) fechaRev = fechaISO(v) }))
    wsO.eachRow((row) => row.eachCell((c) => {
      const t = txt(valor(c))
      if (!t || IGNORAR.test(t)) return
      const imp = numeroEn(t)
      if (!imp || !/€/.test(t)) { pendiente(`Observación: «${t}»`, 'Excel · observaciones', 'Observación del Excel'); return }
      let fecha = fechaRev || hoyISO
      const fm = sinAcentos(t.toLowerCase()).match(/(\d{1,2})\s+(?:de\s+)?([a-z]+)\s+(?:de\s+)?(\d{4})/)
      if (fm && MES_N[fm[2]]) fecha = `${fm[3]}-${pad(MES_N[fm[2]])}-${pad(Number(fm[1]))}`
      const l = t.toLowerCase()
      const categoria = /luz/.test(l) ? 'Luz' : /bebida/.test(l) ? 'Bebidas' : /deuda|deb[ií]a|sobre/.test(l) ? 'Devoluciones' : 'Otros gastos'
      res.gastos.push({ fecha, importe: imp, categoria, nota: t, revisar: false })
    }))
  }

  // ---------------- CAJA ----------------
  const wsK = hoja(/CAJA/)
  if (wsK) {
    let numeros = 0
    wsK.eachRow((row) => row.eachCell((c) => { const v = valor(c); if (typeof v === 'number') numeros++ }))
    if (!numeros) res.avisos.push('La hoja CAJA no tiene importes: el saldo de caja queda pendiente de confirmar')
  }
  if (res.ingresos.length) {
    const nombres = [...new Set(res.ingresos.map((i) => i.nota.replace(/^[^:]*:\s*/, '').replace(/\s*\(Excel.*$/, '')).filter((n) => n && !/^(GTS|Donaciones)$/.test(n)))]
    const total = res.ingresos.reduce((s, x) => s + x.importe, 0)
    pendiente(`En el Excel hay ${res.ingresos.length} ingresos en las columnas GTS y Donaciones, por ${euros(total)} en total${nombres.length ? `, con nombres como ${nombres.slice(0, 6).join(', ')}` : ''}. Están marcados «por revisar» en Movimientos. ¿Qué son: invitados, donaciones, otra cosa?`, 'Excel · cuotas', '¿Qué es la columna GTS del Excel?')
  }
  pendiente('Hay que contar el dinero que hay en la caja y apuntarlo en Más → Caja (saldo inicial). Hasta entonces la caja sale como «pendiente», porque el Excel no tenía las bebidas ni casi ningún gasto.', 'Importación', '¿Cuánto dinero hay en la caja?')

  const conocidas = new Set(wb.worksheets.map((w) => w.name))
  res.hojas = [...conocidas]
  return res
}
