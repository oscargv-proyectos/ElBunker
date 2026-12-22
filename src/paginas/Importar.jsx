import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../estado.jsx'
import { Cabecera, EntradaEuros } from '../componentes/ui.jsx'
import { leerExcel } from '../lib/importarExcel.js'
import { construirImportacion } from '../lib/copias.js'
import { crearCalculo, textoEstado } from '../lib/calculo.js'
import { aCentimos, euros, nombreMes } from '../lib/formato.js'

export default function Importar() {
  const { datos, backend, avisar } = useApp()
  const nav = useNavigate()
  const archivo = useRef()
  const [res, setRes] = useState(null)
  const [nombreArchivo, setNombreArchivo] = useState('')
  const [cuotas, setCuotas] = useState([])
  const [ocupado, setOcupado] = useState(false)
  const [progreso, setProgreso] = useState(0)
  const [confirmar, setConfirmar] = useState(false)

  const leer = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setOcupado(true)
    try {
      const r = await leerExcel(await f.arrayBuffer())
      setRes(r); setNombreArchivo(f.name)
      const primero = r.socios.map((s) => s.alta).sort()[0] || '2020-01'
      setCuotas([{ imp: '30', desde: primero }])
    } catch (err) { avisar('No he podido leer el Excel: ' + (err.message || err), 'error', 5000) } finally { setOcupado(false) }
  }

  const cuotasOk = cuotas.length > 0 && cuotas.every((c) => aCentimos(c.imp) > 0 && c.desde)
  const cuotasCent = cuotas.map((c) => ({ importe: aCentimos(c.imp), desde: c.desde })).sort((a, b) => a.desde.localeCompare(b.desde))

  const vista = useMemo(() => {
    if (!res || !cuotasOk) return null
    const d = construirImportacion(res, cuotasCent, datos)
    const calc = crearCalculo(d)
    return { d, calc }
  }, [res, cuotasOk, JSON.stringify(cuotasCent), datos]) // eslint-disable-line react-hooks/exhaustive-deps

  const importar = async () => {
    setOcupado(true); setProgreso(0)
    try {
      await backend.reemplazarTodo(vista.d, {
        accion: 'importar', coleccion: 'todo',
        resumen: `Importa ${nombreArchivo}: ${vista.d.socios.length} socios, ${vista.d.movimientos.length} movimientos, ${res.pendientes.length} dudas al tablón`
      }, datos.config.epoca, setProgreso)
      avisar('Excel importado', 'ok', 3500)
      nav('/', { replace: true })
    } catch (e) { avisar('Error al importar: ' + (e.message || e), 'error', 6000) } finally { setOcupado(false) }
  }

  return (
    <>
      <Cabecera titulo="Importar Excel" atras />
      <main className="contenido">
        {!res && (
          <div className="tarjeta">
            <h2>Excel antiguo</h2>
            <p className="sub" style={{ marginTop: 0 }}>Lee las hojas CUOTAS SOCIOS, PAGO LOCAL y OBSERVACIONES. Cada «si» se convierte en el pago de la cuota de ese mes. Lo que no está claro se marca en azul «por revisar».</p>
            <button className="btn primario" disabled={ocupado} onClick={() => archivo.current.click()}>{ocupado ? 'Leyendo…' : 'Elegir el Excel…'}</button>
            <input ref={archivo} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={leer} />
          </div>
        )}

        {res && (
          <>
            <div className="tarjeta">
              <h2>1 · Cuota de cada época</h2>
              <p className="sub" style={{ marginTop: 0 }}>El Excel no dice cuánto valía la cuota. Ponla aquí (y sus cambios, si los hubo). Luego se puede corregir en Más → Cuota y todo se recalcula.</p>
              {cuotas.map((c, i) => (
                <div key={i} className="botones dos" style={{ marginTop: 0, alignItems: 'end' }}>
                  <label className="campo"><span>Importe</span><EntradaEuros valor={c.imp} onCambio={(v) => setCuotas(cuotas.map((x, j) => (j === i ? { ...x, imp: v } : x)))} /></label>
                  <label className="campo"><span>Desde</span><input className="input" type="month" value={c.desde} onChange={(e) => setCuotas(cuotas.map((x, j) => (j === i ? { ...x, desde: e.target.value } : x)))} /></label>
                </div>
              ))}
              <div className="botones dos" style={{ marginTop: 0 }}>
                <button className="btn chico" onClick={() => setCuotas([...cuotas, { imp: '', desde: '' }])}>Añadir cambio de cuota</button>
                {cuotas.length > 1 && <button className="btn chico" onClick={() => setCuotas(cuotas.slice(0, -1))}>Quitar el último</button>}
              </div>
            </div>

            <div className="tarjeta">
              <h2>2 · Lo que se va a importar</h2>
              <div className="linea"><span>Socios</span><b>{res.socios.length}</b></div>
              <div className="linea"><span>Pagos de cuota («si»)</span><b>{res.pagos.filter((p) => p.cuotaDe).length}</b></div>
              <div className="linea"><span>Saldos a favor anotados</span><b>{res.pagos.filter((p) => !p.cuotaDe).length}</b></div>
              <div className="linea"><span className="azul">Ingresos GTS / donaciones (por revisar)</span><b className="azul">{res.ingresos.length} · {euros(res.ingresos.reduce((s, x) => s + x.importe, 0))}</b></div>
              <div className="linea"><span>Gastos (observaciones)</span><b>{res.gastos.length}</b></div>
              <div className="linea"><span>Gastos fijos</span><b>{res.fijos.map((f) => `${f.nombre} ${euros(f.importe)}`).join(', ') || '—'}</b></div>
              <div className="linea"><span className="azul">Dudas que irán al tablón</span><b className="azul">{res.pendientes.length}</b></div>
              <p className="sub">Nadie queda de baja: podrás darlos de baja desde su ficha. La caja quedará «pendiente de confirmar».</p>
            </div>

            {vista && (
              <div className="tarjeta">
                <h2>Cómo quedarían los socios hoy</h2>
                <table className="tabla">
                  <thead><tr><th>Socio</th><th>Alta</th><th>Último «si»</th><th className="d">Saldo</th></tr></thead>
                  <tbody>
                    {vista.calc.socios.map((s) => {
                      const e = vista.calc.estadoSocio(s)
                      const info = res.socios.find((x) => x.nombre === s.nombre)
                      const c = e.estado === 'debe' ? 'rojo' : e.estado === 'adelantado' ? 'verde' : 'neutro'
                      return (
                        <tr key={s.id}>
                          <td>{s.nombre}</td>
                          <td>{nombreMes(s.periodos[0].alta, true)}</td>
                          <td>{info ? nombreMes(info.ultimoPago, true) : ''}</td>
                          <td className={`d num ${c}`}>{euros(e.saldo)}<br /><span style={{ fontSize: 11 }}>{textoEstado(e)}</span></td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                <p className="sub">Las deudas incluyen los meses sin «si» desde el alta (por ejemplo, los que ya no vienen pero no están de baja, o lo que falta por apuntar).</p>
              </div>
            )}

            {res.avisos.length > 0 && (
              <div className="tarjeta">
                <h2>Notas de la lectura</h2>
                {res.avisos.map((a, i) => <div key={i} className="linea"><span className="sub">{a}</span></div>)}
              </div>
            )}
            <div className="tarjeta revisar">
              <h2 className="azul">Dudas (se publican en el tablón para preguntar)</h2>
              {res.pendientes.map((p, i) => <div key={i} className="linea"><span><b>{p.titulo}</b><br /><span className="sub">{p.texto}</span></span></div>)}
            </div>

            {!confirmar ? (
              <div className="botones">
                <button className="btn primario" disabled={!vista} onClick={() => setConfirmar(true)}>Importar</button>
                <button className="btn" onClick={() => { setRes(null); setConfirmar(false) }}>Elegir otro archivo</button>
              </div>
            ) : (
              <div className="tarjeta">
                <p style={{ marginTop: 0 }}><b>Esto sustituye todos los datos de las cuentas</b> (socios, movimientos, cuotas, gastos fijos, recuentos y las dudas del tablón). Los usuarios y el registro de cambios se mantienen.</p>
                <div className="botones dos">
                  <button className="btn" disabled={ocupado} onClick={() => setConfirmar(false)}>Cancelar</button>
                  <button className="btn primario" disabled={ocupado} onClick={importar}>{ocupado ? `${Math.round(progreso * 100)}%` : 'Sí, importar'}</button>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </>
  )
}
