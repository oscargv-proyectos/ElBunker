import { useEffect, useRef, useState } from 'react'
import { Routes, Route, NavLink, useLocation, useNavigate, Navigate } from 'react-router-dom'
import { useApp } from './estado.jsx'
import { iconos, useHoja } from './componentes/ui.jsx'
import { HojaMovimiento } from './componentes/FormMovimiento.jsx'
import Login, { Pendiente } from './paginas/Login.jsx'
import Inicio from './paginas/Inicio.jsx'
import Socios, { FichaSocio } from './paginas/Socios.jsx'
import Movimientos from './paginas/Movimientos.jsx'
import Historico from './paginas/Historico.jsx'
import Mas from './paginas/Mas.jsx'
import { AjustesCuota, AjustesCategorias, AjustesFijos, AjustesCaja } from './paginas/Ajustes.jsx'
import Usuarios from './paginas/Usuarios.jsx'
import Copias from './paginas/Copias.jsx'
import Importar from './paginas/Importar.jsx'
import Registro from './paginas/Registro.jsx'
import Pendientes from './paginas/Pendientes.jsx'
import Cuenta from './paginas/Cuenta.jsx'
import Bebidas, { CatalogoBebidas, CompraBebidas, RecuentoBebidas } from './paginas/Bebidas.jsx'
import Tablon from './paginas/Tablon.jsx'

export default function App() {
  const { usuario, perfil, puedeVer, cargando, aviso, backend } = useApp()

  if (!backend || usuario === undefined || (usuario && perfil === undefined)) return <Cargando />
  if (!usuario) return <><Login /><Aviso aviso={aviso} /></>
  if (!perfil || perfil.rol === 'pendiente' || !puedeVer) return <><Pendiente /><Aviso aviso={aviso} /></>
  if (cargando) return <Cargando />
  return <Interior />
}

function Cargando() {
  return <div className="cargando"><img src={import.meta.env.BASE_URL + "icons/icon-192.png"} alt="Cargando" /></div>
}

function Aviso({ aviso }) {
  if (!aviso) return null
  return <div key={aviso.id} className={`aviso-flotante ${aviso.tipo}`} role="status">{aviso.texto}</div>
}

// Botón atrás del móvil: en Inicio pide una segunda pulsación para salir.
function useGuardiaSalida() {
  const loc = useLocation()
  const nav = useNavigate()
  const { avisar } = useApp()
  const iniciado = useRef(false)
  const timer = useRef(null)

  useEffect(() => {
    if (iniciado.current) return
    iniciado.current = true
    const destino = loc.pathname + loc.search
    nav('/', { replace: true, state: { guardia: true } })
    nav('/', { state: null })
    if (destino !== '/') nav(destino)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!loc.state?.guardia || !iniciado.current) return
    // Estamos en la entrada de guardia: un segundo "atrás" ahora cierra la app.
    avisar('Pulsa otra vez atrás para salir', 'info', 2000)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      if (window.history.state?.usr?.guardia) nav('/', { state: null })
    }, 2000)
    return () => clearTimeout(timer.current)
  }, [loc.key]) // eslint-disable-line react-hooks/exhaustive-deps
}

function BarraNav({ enAjustes }) {
  const { cuentasPendientes } = useApp()
  const nav = useNavigate()
  const loc = useLocation()
  const ir = (e, ruta) => {
    e.preventDefault()
    const idx = window.history.state?.idx ?? 0
    if (ruta === '/') {
      if (loc.pathname === '/' && !loc.state?.guardia) return
      if (idx > 1) nav(1 - idx) // vuelve a la entrada de Inicio sin apilar
      else nav('/', { replace: true, state: null })
      return
    }
    if (loc.pathname === ruta) return
    // desde Inicio se apila (atrás vuelve a Inicio); entre pestañas se sustituye
    nav(ruta, { replace: loc.pathname !== '/' })
  }
  const cls = ({ isActive }) => (isActive ? 'activo' : '')
  return (
    <nav className="nav">
      <NavLink to="/" end className={cls} onClick={(e) => ir(e, '/')}>{iconos.inicio}Inicio</NavLink>
      <NavLink to="/movimientos" className={cls} onClick={(e) => ir(e, '/movimientos')}>{iconos.movimientos}Movimientos</NavLink>
      <NavLink to="/bebidas" className={cls} onClick={(e) => ir(e, '/bebidas')}>{iconos.bebidas}Bebidas</NavLink>
      <NavLink to="/historico" className={cls} onClick={(e) => ir(e, '/historico')}>{iconos.historico}Histórico</NavLink>
      <NavLink to="/tablon" className={cls} onClick={(e) => ir(e, '/tablon')}>{iconos.tablon}Tablón</NavLink>
      <NavLink to="/mas" className={({ isActive }) => (isActive || enAjustes ? 'activo' : '')} onClick={(e) => ir(e, '/mas')}><span className="con-punto">{iconos.mas}{cuentasPendientes > 0 && <i className="punto-aviso" />}</span>Más</NavLink>
    </nav>
  )
}

function Interior() {
  const { puedeEditar, aviso, esAdmin, datos } = useApp()
  const hoja = useHoja()
  const loc = useLocation()
  useGuardiaSalida()
  const [avisoCopia, setAvisoCopia] = useState(false)

  useEffect(() => {
    if (!esAdmin) return
    const u = datos?.config?.ultimaCopia
    const tres = 1000 * 60 * 60 * 24 * 91
    setAvisoCopia(!u || Date.now() - u > tres)
  }, [esAdmin, datos?.config?.ultimaCopia])

  const enAjustes = loc.pathname.startsWith('/mas/')
  const sinBoton = enAjustes || loc.pathname.startsWith('/bebidas/') || loc.pathname === '/tablon'
  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<Inicio avisoCopia={avisoCopia} />} />
        <Route path="/socios" element={<Socios />} />
        <Route path="/socio/:id" element={<FichaSocio />} />
        <Route path="/movimientos" element={<Movimientos />} />
        <Route path="/historico" element={<Historico />} />
        <Route path="/bebidas" element={<Bebidas />} />
        <Route path="/tablon" element={<Tablon />} />
        {puedeEditar && <Route path="/bebidas/catalogo" element={<CatalogoBebidas />} />}
        {puedeEditar && <Route path="/bebidas/compra" element={<CompraBebidas />} />}
        {puedeEditar && <Route path="/bebidas/recuento" element={<RecuentoBebidas />} />}
        <Route path="/mas" element={<Mas />} />
        <Route path="/mas/cuenta" element={<Cuenta />} />
        <Route path="/mas/registro" element={<Registro />} />
        <Route path="/mas/pendientes" element={<Pendientes />} />
        {puedeEditar && <Route path="/mas/cuota" element={<AjustesCuota />} />}
        {puedeEditar && <Route path="/mas/categorias" element={<AjustesCategorias />} />}
        {puedeEditar && <Route path="/mas/fijos" element={<AjustesFijos />} />}
        {puedeEditar && <Route path="/mas/caja" element={<AjustesCaja />} />}
        {esAdmin && <Route path="/mas/usuarios" element={<Usuarios />} />}
        {esAdmin && <Route path="/mas/copias" element={<Copias />} />}
        {esAdmin && <Route path="/mas/importar" element={<Importar />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {puedeEditar && !sinBoton && (
        <button className="fab" aria-label="Añadir movimiento" onClick={() => hoja.abrir('mov', {})}>+</button>
      )}
      <BarraNav enAjustes={enAjustes} />
      <HojaMovimiento hoja={hoja} />
      <Aviso aviso={aviso} />
    </div>
  )
}
