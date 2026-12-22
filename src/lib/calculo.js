// Todos los saldos se calculan a partir de los movimientos: no se guardan.
// Así, corregir un movimiento antiguo recalcula sin más todo lo posterior.
import { mesIdx, idxMes, mesDe, finDeMes, mesActual, hoy, numero } from './formato.js'

const vivos = (lista) => (lista || []).filter((x) => !x.borrado)

export function crearCalculo(datos) {
  const cuotas = vivos(datos.cuotas).sort((a, b) => a.desde.localeCompare(b.desde))
  const socios = vivos(datos.socios)
  const movs = vivos(datos.movimientos).sort((a, b) => a.fecha.localeCompare(b.fecha))
  const fijos = vivos(datos.gastosFijos)
  const config = datos.config || {}

  // Antes de la primera cuota definida se aplica esa primera cuota
  const cuotaEn = (mes) => {
    let imp = cuotas.length ? cuotas[0].importe : 0
    for (const c of cuotas) {
      if (c.desde <= mes) imp = c.importe
      else break
    }
    return imp
  }
  const cuotaActual = () => cuotaEn(mesActual())

  const importeMov = (m) => {
    if (typeof m.importe === 'number') return m.importe
    if (m.cuotaDe) return cuotaEn(m.cuotaDe)
    return 0
  }
  // Efecto en caja (+ entra, - sale)
  const signo = (m) => {
    if (m.tipo === 'gasto') return -importeMov(m)
    return importeMov(m) // pago, ingreso y ajuste (el ajuste ya lleva su signo)
  }

  const pagosPorSocio = new Map()
  for (const m of movs) {
    if (m.tipo === 'pago' && m.socioId) {
      if (!pagosPorSocio.has(m.socioId)) pagosPorSocio.set(m.socioId, [])
      pagosPorSocio.get(m.socioId).push(m)
    }
  }

  // Meses acordados sin cuota (sigue siendo socio pero no paga)
  const exentoEn = (socio, mes) => (socio.exentos || []).some((e) => e.desde <= mes && mes <= (e.hasta || e.desde))
  const activoEn = (socio, mes) =>
    (socio.periodos || []).some((p) => p.alta <= mes && (!p.baja || mes <= p.baja))
  const esActivo = (socio, mes = mesActual()) => activoEn(socio, mes)
  const altaDe = (socio) => (socio.periodos || []).map((p) => p.alta).sort()[0]
  const bajaDe = (socio) => {
    const ps = socio.periodos || []
    const ultimo = [...ps].sort((a, b) => a.alta.localeCompare(b.alta)).pop()
    return ultimo?.baja || null
  }

  function devengado(socio, hastaMes) {
    let total = 0
    let meses = 0
    for (const p of socio.periodos || []) {
      const ini = mesIdx(p.alta)
      const fin = Math.min(mesIdx(hastaMes), p.baja ? mesIdx(p.baja) : Infinity)
      for (let i = ini; i <= fin; i++) {
        if (exentoEn(socio, idxMes(i))) continue
        total += cuotaEn(idxMes(i))
        meses++
      }
    }
    return { total, meses }
  }

  // Reparto de lo pagado entre los meses, del más antiguo al más nuevo.
  // Lo que sobra cubre los meses siguientes; si no llega a una cuota, queda «a cuenta».
  function reparto(socio, pagado, hastaMes) {
    const periodos = [...(socio.periodos || [])].sort((x, y) => x.alta.localeCompare(y.alta))
    const tope = mesIdx(hastaMes)
    const meses = []
    let resto = pagado
    const cubrir = (i, futuro) => {
      const mes = idxMes(i)
      if (exentoEn(socio, mes)) { meses.push({ mes, cuota: 0, cubierto: 0, futuro, estado: 'exento' }); return }
      const cuota = cuotaEn(mes)
      const cubierto = Math.min(cuota, Math.max(0, resto))
      resto -= cubierto
      meses.push({ mes, cuota, cubierto, futuro, estado: cubierto >= cuota ? 'pagado' : cubierto > 0 ? 'parcial' : 'pendiente' })
    }
    for (const p of periodos) {
      const fin = Math.min(tope, p.baja ? mesIdx(p.baja) : Infinity)
      for (let i = mesIdx(p.alta); i <= fin; i++) cubrir(i, false)
    }
    // Adelanto: meses futuros mientras siga de alta y quede dinero
    const ultimo = periodos[periodos.length - 1]
    if (resto > 0 && ultimo && (!ultimo.baja || mesIdx(ultimo.baja) > tope)) {
      const fin = ultimo.baja ? mesIdx(ultimo.baja) : tope + 600
      for (let i = Math.max(tope, mesIdx(ultimo.alta) - 1) + 1; resto > 0 && i <= fin; i++) {
        if (!cuotaEn(idxMes(i))) break
        cubrir(i, true)
      }
    }
    const debe = meses.filter((m) => !m.futuro && (m.estado === 'pendiente' || m.estado === 'parcial'))
    const parcialDebe = debe.find((m) => m.estado === 'parcial')
    const parcialFuturo = meses.find((m) => m.futuro && m.estado === 'parcial')
    const primeroSinPagar = meses.findIndex((m) => m.estado === 'pendiente' || m.estado === 'parcial')
    const conCuota = (lista) => [...lista].reverse().find((m) => m.estado === 'pagado')?.mes || null
    const pagadoHasta = primeroSinPagar === -1 ? conCuota(meses) : conCuota(meses.slice(0, primeroSinPagar))
    return {
      meses,
      pagadoHasta,
      debeLista: debe.map((m) => m.mes),
      mesesDebe: debe.filter((m) => m.estado === 'pendiente').length,
      faltaParcial: parcialDebe ? parcialDebe.cuota - parcialDebe.cubierto : 0,
      mesesAdelantados: meses.filter((m) => m.futuro && m.estado === 'pagado').length,
      aCuenta: parcialFuturo ? parcialFuturo.cubierto : 0,
      mesACuenta: parcialFuturo?.mes || null,
      sobrante: resto > 0 ? resto : 0 // dinero que no tiene mes donde ir (socio de baja)
    }
  }

  // Estado de un socio a una fecha de corte (por defecto, hoy)
  function estadoSocio(socio, fechaCorte = hoy(), extra = 0) {
    const hastaMes = mesDe(fechaCorte)
    const pagos = (pagosPorSocio.get(socio.id) || []).filter((m) => m.fecha <= fechaCorte)
    const pagado = pagos.reduce((s, m) => s + importeMov(m), 0) + extra
    const dev = devengado(socio, hastaMes)
    const saldo = pagado - dev.total
    const ref = cuotaEn(hastaMes) || cuotaActual()
    let estado = 'aldia'
    if (saldo > 0) estado = 'adelantado'
    if (saldo < 0) estado = 'debe'
    return {
      saldo, pagado, devengado: dev.total, mesesDevengados: dev.meses, estado,
      meses: ref ? Math.abs(saldo) / ref : 0,
      reparto: reparto(socio, pagado, hastaMes),
      revisar: pagos.some((m) => m.revisar),
      activo: activoEn(socio, hastaMes)
    }
  }

  // Qué meses cubriría un pago nuevo de «importe» céntimos
  function simularPago(socio, importe) {
    const antes = estadoSocio(socio)
    const despues = estadoSocio(socio, hoy(), importe)
    const estadoAntes = new Map(antes.reparto.meses.map((m) => [m.mes, m.cubierto]))
    const cubre = despues.reparto.meses.filter((m) => m.estado === 'pagado' && (estadoAntes.get(m.mes) || 0) < m.cuota).map((m) => m.mes)
    return { antes, despues, cubre }
  }

  const inicio = config.saldoInicial && typeof config.saldoInicial.importe === 'number' ? config.saldoInicial : null

  // Cargos de gastos fijos de un mes (se cargan el día 1 de cada mes de vigencia)
  function fijosDelMes(mes) {
    const res = []
    for (const f of fijos) {
      if (f.desde && mes < f.desde) continue
      if (f.hasta && mes > f.hasta) continue
      const imps = [...(f.importes || [])].sort((a, b) => a.desde.localeCompare(b.desde))
      let imp = 0
      for (const i of imps) if (i.desde <= mes) imp = i.importe
      if (imp) res.push({ fijo: f, importe: imp })
    }
    return res
  }

  const cuentaParaCaja = (fecha) => !inicio || fecha > inicio.fecha

  function caja(fechaCorte = hoy()) {
    let total = inicio && inicio.fecha <= fechaCorte ? inicio.importe : 0
    for (const m of movs) {
      if (m.fecha > fechaCorte) break
      if (cuentaParaCaja(m.fecha)) total += signo(m)
    }
    const primerMes = primerMesDatos()
    if (primerMes) {
      for (let i = mesIdx(primerMes); i <= mesIdx(mesDe(fechaCorte)); i++) {
        const mes = idxMes(i)
        const dia1 = `${mes}-01`
        if (dia1 > fechaCorte || !cuentaParaCaja(dia1)) continue
        for (const c of fijosDelMes(mes)) total -= c.importe
      }
    }
    return total
  }

  function primerMesDatos() {
    const cand = []
    if (movs.length) cand.push(mesDe(movs[0].fecha))
    for (const f of fijos) if (f.desde) cand.push(f.desde)
    for (const s of socios) { const a = altaDe(s); if (a) cand.push(a) }
    if (inicio) cand.push(mesDe(inicio.fecha))
    return cand.sort()[0] || null
  }

  function movimientosDelMes(mes) {
    return movs.filter((m) => mesDe(m.fecha) === mes)
  }

  function resumenMes(mes) {
    const lista = movimientosDelMes(mes)
    let ingresos = 0, gastos = 0, cuotasCobradas = 0, otrosIngresos = 0, variables = 0, ajustes = 0
    const porCategoria = {}
    for (const m of lista) {
      const v = importeMov(m)
      if (m.tipo === 'pago') { ingresos += v; cuotasCobradas += v }
      else if (m.tipo === 'ingreso') {
        ingresos += v; otrosIngresos += v
        porCategoria[m.categoriaId] = (porCategoria[m.categoriaId] || 0) + v
      } else if (m.tipo === 'gasto') {
        gastos += v; variables += v
        porCategoria[m.categoriaId] = (porCategoria[m.categoriaId] || 0) - v
      } else if (m.tipo === 'ajuste') {
        ajustes += v
      }
    }
    const fijosMes = fijosDelMes(mes)
    const totalFijos = fijosMes.reduce((s, c) => s + c.importe, 0)
    gastos += totalFijos
    return {
      mes, movimientos: lista, ingresos, gastos, cuotasCobradas, otrosIngresos, variables,
      fijos: fijosMes, totalFijos, ajustes, porCategoria,
      resultado: ingresos - gastos + ajustes,
      cajaCierre: caja(finDeMes(mes))
    }
  }

  function mesesConDatos() {
    const primero = primerMesDatos() || mesActual()
    const res = []
    for (let i = mesIdx(mesActual()); i >= mesIdx(primero); i--) res.push(idxMes(i))
    return res
  }

  return {
    cuotaEn, cuotaActual, importeMov, signo, activoEn, exentoEn, esActivo, altaDe, bajaDe,
    estadoSocio, simularPago, caja, fijosDelMes, resumenMes, movimientosDelMes, mesesConDatos,
    cajaConfirmada: !!inicio, inicio,
    pagosDe: (socioId) => pagosPorSocio.get(socioId) || [],
    socios, movs, cuotas, fijos
  }
}

const eur = (c) => `${numero(c / 100, c % 100 ? 2 : 0)} €`
const nMeses = (n) => `${n} ${n === 1 ? 'mes' : 'meses'}`

export function textoEstado(est) {
  const r = est.reparto
  if (est.estado === 'aldia' || !r) return 'Al día'
  if (est.estado === 'adelantado') {
    if (r.mesesAdelantados) return `${nMeses(r.mesesAdelantados)} adelantado${r.aCuenta ? ` + ${eur(r.aCuenta)}` : ''}`
    return `${eur(r.aCuenta || est.saldo)} a cuenta`
  }
  if (r.mesesDebe) return `Debe ${nMeses(r.mesesDebe)}${r.faltaParcial ? ` y ${eur(r.faltaParcial)}` : ''}`
  return `Debe ${eur(-est.saldo)}`
}
