import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { textoEstado } from '../lib/calculo.js'
import { euros, nombreMes, mesActual, MESES, sumarMeses } from '../lib/formato.js'

// ---- Hojas (modales) ligadas al historial: el botón "atrás" las cierra ----
export function useHoja() {
  const loc = useLocation()
  const nav = useNavigate()
  const actual = loc.state?.hoja ? { nombre: loc.state.hoja, params: loc.state.params || {} } : null
  const abrir = useCallback((nombre, params = {}) => {
    nav(loc.pathname + loc.search, { state: { hoja: nombre, params } })
  }, [nav, loc.pathname, loc.search])
  const cerrar = useCallback(() => {
    if (loc.key !== 'default') nav(-1)
    else nav(loc.pathname + loc.search, { replace: true, state: null })
  }, [nav, loc.key, loc.pathname, loc.search])
  // cambiar de hoja sin apilar otra entrada
  const sustituir = useCallback((nombre, params = {}) => {
    nav(loc.pathname + loc.search, { replace: true, state: { hoja: nombre, params } })
  }, [nav, loc.pathname, loc.search])
  return { actual, abrir, cerrar, sustituir, es: (n) => actual?.nombre === n }
}

export function Hoja({ abierta, titulo, onCerrar, children, accion, accionDerecha }) {
  useEffect(() => {
    if (!abierta) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [abierta])
  if (!abierta) return null
  return (
    <div className="velo" onClick={onCerrar}>
      <div className="hoja" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="asa" />
        <div className="hoja-cab">
          {accion}
          <h3>{titulo}</h3>
          {accionDerecha}
          <button className="cerrar" onClick={onCerrar} aria-label="Cerrar">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Cabecera({ titulo, atras = false, derecha }) {
  const nav = useNavigate()
  const loc = useLocation()
  return (
    <header className="cabecera">
      {atras ? (
        <button className="btn-atras" aria-label="Atrás" onClick={() => (loc.key !== 'default' ? nav(-1) : nav('/'))}>‹</button>
      ) : (
        <img className="logo" src={import.meta.env.BASE_URL + "icons/icon-192.png"} alt="" />
      )}
      <h1>{titulo}</h1>
      {derecha}
    </header>
  )
}

export function EntradaEuros({ valor, onCambio, autoFocus, placeholder = '0,00' }) {
  return (
    <div className="input-euros">
      <input
        className="input num" inputMode="decimal" autoFocus={autoFocus} placeholder={placeholder}
        value={valor} onChange={(e) => onCambio(e.target.value.replace(/[^\d.,-]/g, ''))}
      />
    </div>
  )
}

export const colorEstado = (e) => (e.estado === 'adelantado' ? 'verde' : e.estado === 'debe' ? 'rojo' : 'neutro')

export function ImporteEstado({ est, cuota }) {
  const c = colorEstado(est)
  return (
    <div style={{ textAlign: 'right' }}>
      <div className={`importe num ${c}`}>{est.saldo > 0 ? '+' : ''}{euros(est.saldo)}</div>
      <div className={`detalle ${c}`} style={{ fontSize: 12 }}>{textoEstado(est)}</div>
    </div>
  )
}

export function SelectorMes({ meses, valor, onCambio }) {
  const i = meses.indexOf(valor)
  return (
    <div className="selector-mes">
      <button className="btn" disabled={i >= meses.length - 1} onClick={() => onCambio(meses[i + 1])} aria-label="Mes anterior">‹</button>
      <select className="input" value={valor} onChange={(e) => onCambio(e.target.value)}>
        {meses.map((m) => <option key={m} value={m}>{nombreMes(m)}</option>)}
      </select>
      <button className="btn" disabled={i <= 0} onClick={() => onCambio(meses[i - 1])} aria-label="Mes siguiente">›</button>
    </div>
  )
}

export const iconos = {
  inicio: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" /></svg>,
  movimientos: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3" /></svg>,
  bebidas: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 2.5h4M10.5 2.5v4.2c0 .8-.4 1.5-1 2L8.6 9.6A3 3 0 0 0 7.5 12v8a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5v-8a3 3 0 0 0-1.1-2.4l-.9-.9c-.6-.5-1-1.2-1-2V2.5" /><path d="M7.5 14h9" /></svg>,
  tablon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="14" rx="2" /><path d="M7 9h10M7 13h6M9 18l-1.5 3M15 18l1.5 3" /></svg>,
  historico: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4.5" width="18" height="16" rx="2" /><path d="M3 9.5h18M8 2.5v4M16 2.5v4" /></svg>,
  mas: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
}

// Cuadrícula de meses de un socio: pagado, a medias, pendiente o cubierto por adelantado
export function MesesSocio({ reparto }) {
  const [todos, setTodos] = useState(false)
  const [sel, setSel] = useState(null)
  const porMes = new Map(reparto.meses.map((m) => [m.mes, m]))
  const anios = [...new Set(reparto.meses.map((m) => Number(m.mes.slice(0, 4))))].sort((a, b) => b - a)
  const visibles = todos ? anios : anios.slice(0, 3)
  const actual = mesActual()
  const detalle = sel && porMes.get(sel)
  return (
    <div>
      {visibles.map((y) => (
        <div key={y} className="anio">
          <span className="anio-n">{y}</span>
          <div className="anio-meses">
            {MESES.map((n, i) => {
              const mes = `${y}-${String(i + 1).padStart(2, '0')}`
              const m = porMes.get(mes)
              const cls = !m ? 'fuera' : m.estado === 'pagado' ? (m.futuro ? 'adelantado' : 'pagado') : m.estado
              return (
                <button key={mes} className={`mes-celda ${cls} ${mes === actual ? 'hoy' : ''} ${sel === mes ? 'sel' : ''}`}
                  disabled={!m} onClick={() => setSel(sel === mes ? null : mes)} aria-label={`${nombreMes(mes)}: ${cls}`}>
                  {n.charAt(0).toUpperCase()}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      {detalle && (
        <p className="sub" style={{ margin: '6px 0 0' }}>
          <b>{nombreMes(detalle.mes)}</b>{detalle.estado === 'exento' ? '' : `: cuota ${euros(detalle.cuota)}`} · {detalle.estado === 'exento' ? 'sin cuota (acordado)' : detalle.estado === 'pagado' ? (detalle.futuro ? 'cubierta por adelantado' : 'pagada') : detalle.estado === 'parcial' ? `pagados ${euros(detalle.cubierto)}, faltan ${euros(detalle.cuota - detalle.cubierto)}` : 'sin pagar'}
        </p>
      )}
      <div className="leyenda">
        <span><i className="mes-celda pagado" />Pagado</span>
        <span><i className="mes-celda adelantado" />Adelantado</span>
        <span><i className="mes-celda parcial" />A medias</span>
        <span><i className="mes-celda pendiente" />Debe</span>
        {reparto.meses.some((m) => m.estado === 'exento') && <span><i className="mes-celda exento" />Sin cuota</span>}
      </div>
      {anios.length > 3 && <button className="btn chico" style={{ marginTop: 8 }} onClick={() => setTodos(!todos)}>{todos ? 'Ver menos años' : `Ver los ${anios.length} años`}</button>}
    </div>
  )
}

// Desplegable de meses (funciona en todos los navegadores, a diferencia de <input type="month">)
export function ElegirMes({ valor, onCambio, atras = 84, adelante = 24, vacio }) {
  const lista = []
  for (let i = adelante; i >= -atras; i--) lista.push(sumarMeses(mesActual(), i))
  if (valor && !lista.includes(valor)) lista.push(valor)
  return (
    <select className="input" value={valor || ''} onChange={(e) => onCambio(e.target.value)}>
      {vacio && <option value="">{vacio}</option>}
      {lista.map((m) => <option key={m} value={m}>{nombreMes(m)}</option>)}
    </select>
  )
}
