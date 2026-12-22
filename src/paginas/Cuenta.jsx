import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../estado.jsx'
import { Cabecera } from '../componentes/ui.jsx'
import { ROLES } from '../backend/comun.js'
import { firebaseConfigurado } from '../backend/index.js'

export default function Cuenta() {
  const { perfil, usuario, backend, avisar } = useApp()
  const [confirmar, setConfirmar] = useState(false)
  const demo = backend.modo === 'demo'
  const nav = useNavigate()
  const salir = async () => { nav('/', { replace: true }); await backend.salir() }
  return (
    <>
      <Cabecera titulo="Mi cuenta" atras />
      <main className="contenido">
        <div className="tarjeta">
          <div className="medio">{perfil.nombre}</div>
          <div className="sub">{ROLES[perfil.rol]}{usuario.email ? ` · ${usuario.email}` : ''}</div>
        </div>
        <div className="botones">
          <button className="btn" onClick={salir}>Cerrar sesión</button>
          {demo && !confirmar && <button className="btn peligro" onClick={() => setConfirmar(true)}>Reiniciar datos de la demo</button>}
          {demo && confirmar && (
            <button className="btn peligro" onClick={async () => { await backend.reiniciarDemo(); avisar('Demo reiniciada', 'ok'); setConfirmar(false) }}>Sí, borrar y volver a los datos de ejemplo</button>
          )}
        </div>
        {!firebaseConfigurado && <p className="sub" style={{ marginTop: 20 }}>Modo demo: los datos se guardan solo en este navegador. Configura Firebase para usarla de verdad.</p>}
      </main>
    </>
  )
}
