import { Link } from 'react-router-dom'
import { useApp } from '../estado.jsx'
import { Cabecera, useHoja } from '../componentes/ui.jsx'
import { euros, fechaMovimiento } from '../lib/formato.js'

// Movimientos marcados «por revisar» (las dudas están en el tablón)
export default function Pendientes() {
  const { calc, puedeEditar, socio, categoria } = useApp()
  const hoja = useHoja()
  const movs = calc.movs.filter((m) => m.revisar).slice().reverse()
  return (
    <>
      <Cabecera titulo="Movimientos por revisar" atras />
      <main className="contenido">
        <p className="sub" style={{ marginTop: 0 }}>Movimientos marcados en azul porque no está claro qué son. Las preguntas generales están en el <Link to="/tablon">tablón</Link>.</p>
        {movs.length === 0 ? <p className="vacio">Ninguno.</p> : (
          <div className="lista">
            {movs.map((m) => (
              <button key={m.id} className="item revisar" onClick={() => hoja.abrir('mov', { id: m.id })}>
                <div className="cuerpo">
                  <div className="titulo">{m.tipo === 'pago' ? socio(m.socioId)?.nombre : categoria(m.categoriaId)?.nombre} · {euros(calc.importeMov(m))}</div>
                  <div className="detalle">{fechaMovimiento(m)} · {m.nota || m.notaRevision}</div>
                </div>
              </button>
            ))}
          </div>
        )}
        {movs.length > 0 && puedeEditar && <p className="sub">Toca uno para corregirlo y quitarle la marca «por revisar».</p>}
      </main>
    </>
  )
}
