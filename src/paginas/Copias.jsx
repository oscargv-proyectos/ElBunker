import { useRef, useState } from 'react'
import { useApp } from '../estado.jsx'
import { Cabecera, Hoja, useHoja } from '../componentes/ui.jsx'
import { generarCopia, compartirODescargar, validarCopia } from '../lib/copias.js'
import { fechaHora } from '../lib/formato.js'

export default function Copias() {
  const { datos, guardarConfig, backend, avisar } = useApp()
  const hoja = useHoja()
  const [ocupado, setOcupado] = useState(false)
  const [copia, setCopia] = useState(null)
  const [texto, setTexto] = useState('')
  const [progreso, setProgreso] = useState(0)
  const archivo = useRef()
  const ultima = datos.config.ultimaCopia

  const hacer = async () => {
    setOcupado(true)
    try {
      const archivos = await generarCopia(datos)
      const r = await compartirODescargar(archivos)
      if (r !== 'cancelado') {
        guardarConfig({ ultimaCopia: Date.now() }, 'Copia de seguridad')
        avisar(r === 'compartido' ? 'Copia compartida' : 'Copia descargada', 'ok')
      }
    } catch (e) { avisar('Error al hacer la copia: ' + (e.message || e), 'error', 5000) } finally { setOcupado(false) }
  }

  const leer = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      const obj = validarCopia(JSON.parse(await f.text()))
      setCopia({ obj, nombre: f.name }); setTexto(''); hoja.abrir('restaurar', {})
    } catch (err) { avisar(err.message || 'Archivo no válido', 'error', 4000) }
  }

  const restaurar = async () => {
    setOcupado(true); setProgreso(0)
    try {
      const { obj } = copia
      const datosNuevos = { ...obj, config: { ...obj.config, ultimaCopia: datos.config.ultimaCopia || obj.config?.ultimaCopia || null } }
      await backend.reemplazarTodo(datosNuevos, { accion: 'restaurar', coleccion: 'todo', resumen: `Restaura la copia ${copia.nombre} (${obj.movimientos.length} movimientos, ${obj.socios.length} socios)` }, datos.config.epoca, setProgreso)
      avisar('Copia restaurada', 'ok'); hoja.cerrar()
    } catch (e) { avisar('Error al restaurar: ' + (e.message || e), 'error', 6000) } finally { setOcupado(false) }
  }

  return (
    <>
      <Cabecera titulo="Copias de seguridad" atras />
      <main className="contenido">
        <div className="tarjeta">
          <h2>Última copia</h2>
          <div className="medio">{ultima ? fechaHora(ultima) : 'Ninguna'}</div>
          <p className="sub">Se guardan dos archivos: un Excel para leerlo y un JSON para poder restaurar. En el móvil se abre el menú de compartir (guárdalos en Drive, WhatsApp, correo…).</p>
          <button className="btn primario" disabled={ocupado} onClick={hacer}>{ocupado ? 'Preparando…' : 'Hacer copia ahora'}</button>
        </div>
        <div className="tarjeta">
          <h2>Restaurar</h2>
          <p className="sub" style={{ marginTop: 0 }}>Sustituye todos los datos de las cuentas por los de una copia JSON. Los usuarios y el registro de cambios no se tocan.</p>
          <button className="btn peligro" disabled={ocupado} onClick={() => archivo.current.click()}>Elegir copia JSON…</button>
          <input ref={archivo} type="file" accept="application/json,.json" hidden onChange={leer} />
        </div>
      </main>
      <Hoja abierta={hoja.es('restaurar') && !!copia} titulo="Restaurar copia" onCerrar={() => !ocupado && hoja.cerrar()}>
        {copia && (
          <div>
            <p style={{ marginTop: 0 }}><b>{copia.nombre}</b><br /><span className="sub">Hecha el {fechaHora(copia.obj.fecha)} · {copia.obj.socios.length} socios · {copia.obj.movimientos.length} movimientos</span></p>
            <div className="banner"><div className="txt">Se borrarán los datos actuales y se pondrán los de la copia. Te recomiendo hacer antes una copia de lo actual.</div></div>
            <label className="campo"><span>Escribe RESTAURAR para confirmar</span><input className="input" value={texto} onChange={(e) => setTexto(e.target.value.toUpperCase())} /></label>
            <button className="btn peligro" disabled={texto !== 'RESTAURAR' || ocupado} onClick={restaurar}>{ocupado ? `Restaurando… ${Math.round(progreso * 100)}%` : 'Restaurar'}</button>
          </div>
        )}
      </Hoja>
    </>
  )
}
