import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useApp } from '../estado.jsx'
import { Cabecera, useHoja } from '../componentes/ui.jsx'
import { euros, nombreMes, fechaCorta, fechaMovimiento, mesDe, mesIdx, idxMes, mesActual } from '../lib/formato.js'

const TIPOS = [['', 'Todos'], ['pago', 'Pagos'], ['ingreso', 'Ingresos'], ['gasto', 'Gastos'], ['ajuste', 'Ajustes']]

export default function Movimientos() {
  const { calc, datos, socio, categoria } = useApp()
  const hoja = useHoja()
  const [sp, setSp] = useSearchParams()
  const tipo = sp.get('tipo') || ''
  const mes = sp.get('mes') || ''
  const cat = sp.get('cat') || ''
  const rev = sp.get('rev') === '1'
  const [limite, setLimite] = useState(6)
  const poner = (k, v) => {
    const n = new URLSearchParams(sp)
    if (v) n.set(k, v); else n.delete(k)
    if (k === 'tipo') n.delete('cat')
    setSp(n, { replace: true })
    setLimite(6)
  }

  const meses = calc.mesesConDatos()
  const categorias = (datos.categorias || []).filter((c) => !c.borrado && (!tipo || (tipo === 'gasto' ? c.tipo === 'gasto' : tipo === 'ingreso' ? c.tipo === 'ingreso' : false)))

  const grupos = useMemo(() => {
    const lista = calc.movs.filter((m) =>
      (!tipo || m.tipo === tipo) && (!mes || mesDe(m.fecha) === mes) && (!cat || m.categoriaId === cat) && (!rev || m.revisar))
      .map((m) => ({ ...m, valor: calc.signo(m) }))
    // gastos fijos (se cargan solos el día 1)
    if (!rev && (!tipo || tipo === 'gasto')) {
      const primero = meses[meses.length - 1] || mesActual()
      for (let i = mesIdx(mesActual()); i >= mesIdx(primero); i--) {
        const mm = idxMes(i)
        if (mes && mm !== mes) continue
        for (const c of calc.fijosDelMes(mm)) {
          if (cat && c.fijo.categoriaId !== cat) continue
          lista.push({ id: `fijo-${c.fijo.id}-${mm}`, fijo: true, tipo: 'gasto', fecha: `${mm}-01`, categoriaId: c.fijo.categoriaId, nota: c.fijo.nombre, valor: -c.importe })
        }
      }
    }
    lista.sort((a, b) => b.fecha.localeCompare(a.fecha))
    const g = new Map()
    for (const m of lista) {
      const k = mesDe(m.fecha)
      if (!g.has(k)) g.set(k, [])
      g.get(k).push(m)
    }
    return [...g.entries()]
  }, [calc, tipo, mes, cat, rev, meses])

  const titulo = (m) => {
    if (m.fijo) return `${m.nota} (fijo)`
    if (m.tipo === 'pago') return socio(m.socioId)?.nombre || 'Pago'
    if (m.tipo === 'ajuste') return 'Ajuste de caja'
    return categoria(m.categoriaId)?.nombre || m.tipo
  }
  const detalle = (m) => {
    const partes = [m.fijo ? fechaCorta(m.fecha) : fechaMovimiento(m)]
    if (m.tipo === 'pago') partes.push(m.cuotaDe ? '«si» del Excel' : 'pago de cuota')
    else if (m.socioId) partes.push(socio(m.socioId)?.nombre)
    if (m.nota && !m.fijo && m.nota !== 'Importado del Excel') partes.push(m.nota)
    return partes.filter(Boolean).join(' · ')
  }

  return (
    <>
      <Cabecera titulo="Movimientos" />
      <main className="contenido">
        <div className="chips scroll">
          {TIPOS.map(([v, t]) => <button key={v} className={`chip ${tipo === v ? 'activo' : ''}`} onClick={() => poner('tipo', v)}>{t}</button>)}
        </div>
        <div className="botones dos" style={{ marginTop: 0, marginBottom: 10 }}>
          <select className="input" value={mes} onChange={(e) => poner('mes', e.target.value)} aria-label="Mes">
            <option value="">Todos los meses</option>
            {meses.map((m) => <option key={m} value={m}>{nombreMes(m)}</option>)}
          </select>
          <select className="input" value={cat} onChange={(e) => poner('cat', e.target.value)} aria-label="Categoría" disabled={!categorias.length}>
            <option value="">Todas las categorías</option>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}{c.activa ? '' : ' (inactiva)'}</option>)}
          </select>
        </div>
        <div className="chips">
          <button className={`chip ${rev ? 'activo' : ''}`} style={rev ? { background: 'var(--revisar)', borderColor: 'var(--revisar)' } : {}} onClick={() => poner('rev', rev ? '' : '1')}>Solo «por revisar»</button>
        </div>

        {grupos.length === 0 && <p className="vacio">No hay movimientos con estos filtros.</p>}
        {grupos.slice(0, limite).map(([m, lista]) => {
          const neto = lista.reduce((s, x) => s + x.valor, 0)
          return (
            <section key={m}>
              <div className="seccion-titulo"><span>{nombreMes(m)}</span><span className={`num ${neto >= 0 ? 'verde' : 'rojo'}`} style={{ textTransform: 'none' }}>{neto > 0 ? '+' : ''}{euros(neto)}</span></div>
              <div className="lista">
                {lista.map((x) => (
                  <button key={x.id} className={`item ${x.revisar ? 'revisar' : ''}`} onClick={() => !x.fijo && hoja.abrir('mov', { id: x.id })} style={x.fijo ? { cursor: 'default' } : {}}>
                    <div className="cuerpo">
                      <div className="titulo">{titulo(x)}</div>
                      <div className="detalle">{detalle(x)}</div>
                    </div>
                    <div className={`importe num ${x.valor >= 0 ? 'verde' : 'rojo'}`}>{x.valor > 0 ? '+' : ''}{euros(x.valor)}</div>
                  </button>
                ))}
              </div>
            </section>
          )
        })}
        {grupos.length > limite && <div className="botones"><button className="btn" onClick={() => setLimite(limite + 12)}>Ver meses anteriores</button></div>}
      </main>
    </>
  )
}
