import { useCallback, useEffect, useState } from 'react'
import { useApp } from '../estado.jsx'
import { Cabecera } from '../componentes/ui.jsx'
import { fechaHora, euros } from '../lib/formato.js'

const ACCIONES = { crear: 'Añade', editar: 'Cambia', borrar: 'Borra', restaurar: 'Restaura', importar: 'Importa' }
const OCULTAR = new Set(['id', 'epoca', 'actualizadoEn'])

function diferencias(antes, despues) {
  const a = antes || {}, d = despues || {}
  const claves = [...new Set([...Object.keys(a), ...Object.keys(d)])].filter((k) => !OCULTAR.has(k))
  return claves
    .filter((k) => JSON.stringify(a[k] ?? null) !== JSON.stringify(d[k] ?? null))
    .map((k) => ({ k, a: a[k], d: d[k] }))
}
const mostrar = (k, v) => {
  if (v === null || v === undefined || v === '') return '—'
  if (k === 'importe' && typeof v === 'number') return euros(v)
  if (k === 'saldoInicial' && v && typeof v.importe === 'number') return `${euros(v.importe)} (${v.fecha})`
  if (k === 'ultimaCopia' && typeof v === 'number') return fechaHora(v)
  return typeof v === 'object' ? JSON.stringify(v) : String(v)
}

export default function Registro() {
  const { backend, avisar } = useApp()
  const [items, setItems] = useState([])
  const [cursor, setCursor] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [abierto, setAbierto] = useState(null)

  const cargar = useCallback(async (desde = null) => {
    setCargando(true)
    try {
      const r = await backend.leerRegistro(desde)
      setItems((prev) => (desde ? [...prev, ...r.items] : r.items))
      setCursor(r.cursor)
    } catch (e) { avisar('No se ha podido cargar el registro (¿sin conexión?)', 'error') } finally { setCargando(false) }
  }, [backend, avisar])
  useEffect(() => { cargar() }, [cargar])

  return (
    <>
      <Cabecera titulo="Registro de cambios" atras />
      <main className="contenido">
        {!cargando && items.length === 0 && <p className="vacio">Aún no hay cambios registrados.</p>}
        <div className="lista">
          {items.map((r) => {
            const dif = diferencias(r.antes, r.despues)
            return (
              <button key={r.id} className="item" style={{ alignItems: 'flex-start' }} onClick={() => setAbierto(abierto === r.id ? null : r.id)}>
                <div className="cuerpo">
                  <div className="titulo" style={{ whiteSpace: 'normal' }}>{r.resumen || `${ACCIONES[r.accion] || r.accion} ${r.coleccion}`}</div>
                  <div className="detalle">{fechaHora(r.fecha)} · {r.usuario || '¿?'} · <span className="etiqueta">{ACCIONES[r.accion] || r.accion}</span></div>
                  {abierto === r.id && dif.length > 0 && (
                    <pre className="cambio">{dif.map((x) => `${x.k}: ${mostrar(x.k, x.a)}  →  ${mostrar(x.k, x.d)}`).join('\n')}</pre>
                  )}
                </div>
              </button>
            )
          })}
        </div>
        {cargando && <p className="vacio">Cargando…</p>}
        {cursor && !cargando && <div className="botones"><button className="btn" onClick={() => cargar(cursor)}>Cargar más</button></div>}
      </main>
    </>
  )
}
