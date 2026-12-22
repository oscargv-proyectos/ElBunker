import { Link } from 'react-router-dom'
import { useApp } from '../estado.jsx'
import { Cabecera } from '../componentes/ui.jsx'
import { ROLES } from '../backend/comun.js'
import { euros, fechaCorta } from '../lib/formato.js'

function Fila({ to, titulo, detalle, azul }) {
  return (
    <Link to={to} className={`item ${azul ? 'revisar' : ''}`} style={{ color: 'inherit' }}>
      <div className="cuerpo"><div className="titulo">{titulo}</div>{detalle && <div className="detalle">{detalle}</div>}</div>
      <span className="flecha">›</span>
    </Link>
  )
}

export default function Mas() {
  const { perfil, puedeEditar, esAdmin, calc, datos, backend, cuentasPendientes } = useApp()
  const movsRev = calc.movs.filter((m) => m.revisar).length
  const ultima = datos.config.ultimaCopia
  return (
    <>
      <Cabecera titulo="Más" />
      <main className="contenido">
        <div className="lista">
          <Fila to="/mas/cuenta" titulo={perfil.nombre || 'Mi cuenta'} detalle={`${ROLES[perfil.rol]}${backend.modo === 'demo' ? ' · modo demo' : ''}`} />
        </div>

        <div className="seccion-titulo"><span>Cuentas</span></div>
        <div className="lista">
          <Fila to="/socios" titulo="Socios" detalle="Activos y de baja" />
          <Fila to="/mas/pendientes" titulo="Movimientos por revisar" detalle={movsRev ? `${movsRev} marcados` : 'Ninguno'} azul={movsRev > 0} />
          <Fila to="/mas/registro" titulo="Registro de cambios" detalle="Quién cambió qué y cuándo" />
        </div>

        {puedeEditar && (
          <>
            <div className="seccion-titulo"><span>Ajustes</span></div>
            <div className="lista">
              <Fila to="/mas/cuota" titulo="Cuota mensual" detalle={calc.cuotaActual() ? `${euros(calc.cuotaActual())} al mes` : 'Sin definir'} azul={!calc.cuotaActual()} />
              <Fila to="/mas/categorias" titulo="Categorías" detalle="De ingresos y de gastos" />
              <Fila to="/mas/fijos" titulo="Gastos fijos" detalle="Alquiler y otros cargos mensuales" />
              <Fila to="/mas/caja" titulo="Caja" detalle={calc.cajaConfirmada ? 'Saldo inicial y ajustes' : 'Pendiente de confirmar'} azul={!calc.cajaConfirmada} />
            </div>
          </>
        )}

        {esAdmin && (
          <>
            <div className="seccion-titulo"><span>Administración</span></div>
            <div className="lista">
              <Fila to="/mas/usuarios" titulo="Usuarios y permisos" detalle={cuentasPendientes ? `${cuentasPendientes} ${cuentasPendientes === 1 ? 'cuenta espera' : 'cuentas esperan'} tu aprobación` : 'Aprobar cuentas y dar permisos'} azul={cuentasPendientes > 0} />
              <Fila to="/mas/copias" titulo="Copias de seguridad" detalle={ultima ? `Última: ${fechaCorta(new Date(ultima).toISOString().slice(0, 10))}` : 'Ninguna todavía'} />
              <Fila to="/mas/importar" titulo="Importar el Excel antiguo" detalle="Sustituye los datos actuales" />
            </div>
          </>
        )}
        <p className="sub" style={{ textAlign: 'center', marginTop: 24 }}>El Bunker · v1.0</p>
      </main>
    </>
  )
}
