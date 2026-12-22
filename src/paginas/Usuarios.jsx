import { useCallback, useEffect, useState } from 'react'
import { useApp } from '../estado.jsx'
import { Cabecera, Hoja, useHoja } from '../componentes/ui.jsx'
import { ROLES } from '../backend/comun.js'

const QUE_PUEDE = {
  socio: 'Solo ve las cuentas.',
  autorizado: 'Apunta pagos, gastos, bebidas y socios.',
  admin: 'Todo, también usuarios y copias de seguridad.'
}

export default function Usuarios() {
  const { backend, perfil, avisar, cuentasPendientes } = useApp()
  const hoja = useHoja()
  const [usuarios, setUsuarios] = useState(null)
  const [aprobar, setAprobar] = useState(undefined)

  const cargar = useCallback(async () => {
    try {
      const [u, a] = await Promise.all([backend.listarUsuarios(), backend.leerAprobar()])
      setUsuarios(u.sort((x, y) => (x.nombre || '').localeCompare(y.nombre || '', 'es')))
      setAprobar(a)
    } catch (e) { avisar('No se han podido cargar los usuarios (¿sin conexión?)', 'error') }
  }, [backend, avisar])
  // se recarga cuando alguien nuevo se registra
  useEffect(() => { cargar() }, [cargar, cuentasPendientes])

  const admins = (usuarios || []).filter((u) => u.rol === 'admin')
  const pendientes = (usuarios || []).filter((u) => u.rol === 'pendiente')
  const grupo = (rol) => (usuarios || []).filter((u) => u.rol === rol)

  const cambiarRol = async (u, rol) => {
    if (u.rol === 'admin' && rol !== 'admin' && admins.length <= 1) return avisar('Tiene que quedar al menos un administrador', 'error', 3500)
    try {
      await backend.actualizarUsuario(u.uid, { rol }, { accion: 'editar', coleccion: 'usuarios', docId: u.uid, resumen: `${u.nombre}: ${ROLES[u.rol]} → ${ROLES[rol]}`, antes: { rol: u.rol }, despues: { rol } })
      avisar(u.rol === 'pendiente' ? `${u.nombre} ya puede entrar` : 'Permisos cambiados', 'ok'); hoja.cerrar(); cargar()
    } catch (e) { avisar('No se ha podido cambiar: ' + (e.message || e), 'error') }
  }
  const quitar = async (u) => {
    if (u.rol === 'admin' && admins.length <= 1) return avisar('No puedes quitar al único administrador', 'error')
    try {
      await backend.borrarUsuario(u.uid, { accion: 'borrar', coleccion: 'usuarios', docId: u.uid, resumen: `${u.rol === 'pendiente' ? 'Rechaza' : 'Quita el acceso de'} ${u.nombre}`, antes: { nombre: u.nombre, rol: u.rol } })
      avisar('Hecho', 'ok'); hoja.cerrar(); cargar()
    } catch (e) { avisar('No se ha podido quitar: ' + (e.message || e), 'error') }
  }
  const cambiarAprobar = async (v) => {
    try { await backend.cambiarAprobar(v); setAprobar(v); avisar(v ? 'Las cuentas nuevas tendrás que aprobarlas' : 'Las cuentas nuevas entran como socio directamente', 'ok', 3500) }
    catch (e) { avisar('Error: ' + (e.message || e), 'error') }
  }
  const invitar = async () => {
    const texto = `Para ver las cuentas de El Bunker: entra en ${window.location.origin}, pulsa «Crear cuenta» y pon tu nombre, tu email y una contraseña.`
    if (navigator.share) { try { await navigator.share({ text: texto }) } catch { /* cancelado */ } }
    else { try { await navigator.clipboard.writeText(texto); avisar('Mensaje copiado', 'ok') } catch { avisar(texto, 'info', 8000) } }
  }

  const sel = hoja.es('usuario') ? (usuarios || []).find((u) => u.uid === hoja.actual.params.uid) : null

  const Item = ({ u }) => (
    <button className={`item ${u.rol === 'pendiente' ? 'revisar' : ''}`} onClick={() => hoja.abrir('usuario', { uid: u.uid })}>
      <div className="cuerpo">
        <div className="titulo">{u.nombre}{u.uid === perfil.uid ? ' (tú)' : ''}</div>
        <div className="detalle">{u.email}</div>
      </div>
      {u.rol === 'pendiente' ? <span className="etiqueta azul">Aprobar</span> : <span className="flecha">›</span>}
    </button>
  )

  return (
    <>
      <Cabecera titulo="Usuarios" atras />
      <main className="contenido">
        <div className="tarjeta">
          <h2>Cuentas nuevas</h2>
          <label className="interruptor" style={{ paddingTop: 0 }}>
            <span>Tengo que aprobarlas antes de que entren</span>
            <input type="checkbox" checked={aprobar !== false} disabled={aprobar === undefined} onChange={(e) => cambiarAprobar(e.target.checked)} />
          </label>
          <p className="sub" style={{ margin: 0 }}>
            {aprobar === false
              ? 'Cualquiera que tenga el enlace y cree una cuenta entra como socio y ve las cuentas.'
              : 'Quien cree una cuenta espera a que la aceptes. Recomendado: así nadie de fuera ve nombres ni deudas.'}
          </p>
          <button className="btn" style={{ marginTop: 12 }} onClick={invitar}>Enviar el enlace a los socios</button>
        </div>

        {usuarios === null ? <p className="vacio">Cargando…</p> : (
          <>
            {pendientes.length > 0 && (
              <>
                <div className="seccion-titulo"><span className="azul">Esperando aprobación · {pendientes.length}</span></div>
                <div className="lista">{pendientes.map((u) => <Item key={u.uid} u={u} />)}</div>
              </>
            )}
            {['admin', 'autorizado', 'socio'].map((rol) => grupo(rol).length > 0 && (
              <div key={rol}>
                <div className="seccion-titulo"><span>{ROLES[rol]}{rol === 'admin' ? 'es' : 's'} · {grupo(rol).length}</span></div>
                <div className="lista">{grupo(rol).map((u) => <Item key={u.uid} u={u} />)}</div>
              </div>
            ))}
          </>
        )}
      </main>

      <Hoja abierta={hoja.es('usuario')} titulo={sel?.nombre || 'Usuario'} onCerrar={hoja.cerrar}>
        {sel && (
          <div>
            <p className="sub" style={{ marginTop: 0 }}>{sel.email} · ahora: <b>{ROLES[sel.rol]}</b></p>
            <div className="botones">
              {(sel.rol === 'pendiente' ? ['socio', 'autorizado', 'admin'] : ['socio', 'autorizado', 'admin'].filter((r) => r !== sel.rol)).map((r, i) => (
                <button key={r} className={`btn ${sel.rol === 'pendiente' && i === 0 ? 'primario' : ''}`} onClick={() => cambiarRol(sel, r)} style={{ flexDirection: 'column', gap: 0, minHeight: 60 }}>
                  <span>{sel.rol === 'pendiente' ? 'Aceptar como ' : 'Cambiar a '}{ROLES[r].toLowerCase()}</span>
                  <span style={{ fontSize: 12, fontWeight: 500, opacity: .8 }}>{QUE_PUEDE[r]}</span>
                </button>
              ))}
            </div>
            <div className="botones"><button className="btn peligro" onClick={() => quitar(sel)}>{sel.rol === 'pendiente' ? 'Rechazar' : 'Quitar acceso'}</button></div>
            {sel.rol === 'admin' && <p className="sub">Puede haber más de un administrador. Para pasar el cargo, dale «administrador» a otra persona y luego cambia tu rol.</p>}
            {sel.rol !== 'pendiente' && <p className="sub">«Quitar acceso» le impide ver la app. Si más adelante vuelve, al entrar podrá pedir acceso otra vez y lo aceptas desde aquí.</p>}
          </div>
        )}
      </Hoja>
    </>
  )
}
