import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../estado.jsx'
import { Cabecera, ImporteEstado, colorEstado } from '../componentes/ui.jsx'
import { euros, mesActual, nombreMes, fechaCorta } from '../lib/formato.js'

export default function Inicio({ avisoCopia }) {
  const { calc, datos, puedeEditar, esAdmin } = useApp()
  const nav = useNavigate()
  const mes = mesActual()
  const resumen = useMemo(() => calc.resumenMes(mes), [calc, mes])
  const caja = useMemo(() => calc.caja(), [calc])
  const cuota = calc.cuotaActual()
  const socios = useMemo(() => calc.socios
    .filter((s) => calc.esActivo(s))
    .map((s) => ({ s, e: calc.estadoSocio(s) }))
    .sort((a, b) => a.s.nombre.localeCompare(b.s.nombre, 'es')), [calc])
  const deben = socios.filter((x) => x.e.estado === 'debe').length
  const adelantados = socios.filter((x) => x.e.estado === 'adelantado').length
  const alDia = socios.length - deben - adelantados
  const totalDeuda = socios.reduce((t, x) => t + (x.e.saldo < 0 ? -x.e.saldo : 0), 0)
  const totalFavor = socios.reduce((t, x) => t + (x.e.saldo > 0 ? x.e.saldo : 0), 0)

  return (
    <>
      <Cabecera titulo="El Bunker" />
      <main className="contenido">
        {avisoCopia && (
          <div className="banner">
            <div className="txt"><b>Copia de seguridad</b><br />{datos.config.ultimaCopia ? `La última es del ${fechaCorta(new Date(datos.config.ultimaCopia).toISOString().slice(0, 10))}.` : 'Aún no has hecho ninguna.'} Han pasado más de 3 meses.</div>
            <Link className="btn chico primario" to="/mas/copias">Hacer</Link>
          </div>
        )}

        <div className={`tarjeta ${calc.cajaConfirmada ? '' : 'revisar'}`}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }} onClick={() => puedeEditar && !calc.cajaConfirmada && nav('/mas/caja')}>
            <h2 style={{ margin: 0 }}>Caja</h2>
            {calc.cajaConfirmada
              ? <span className="medio num">{euros(caja)}</span>
              : <span className="azul" style={{ fontWeight: 700 }}>Pendiente de contar</span>}
          </div>
          <Link to={`/historico?mes=${mes}`} style={{ display: 'block', color: 'inherit' }}>
            <div className="fila-3">
              <div><div className="etq">Ingresos {nombreMes(mes, true).split(' ')[0]}</div><div className="val num verde">{euros(resumen.ingresos)}</div></div>
              <div><div className="etq">Gastos</div><div className="val num rojo">{euros(resumen.gastos)}</div></div>
              <div><div className="etq">Resultado</div><div className="val num">{euros(resumen.resultado)}</div></div>
            </div>
          </Link>
        </div>

        <div className="seccion-titulo">
          <span>Socios · {socios.length}</span>
          <Link to="/socios">Todos</Link>
        </div>
        {socios.length > 0 && (
          <div className="resumen-socios">
            <div><b className="num rojo">{euros(totalDeuda)}</b><span>{deben} deben</span></div>
            <div><b className="num verde">{euros(totalFavor)}</b><span>{adelantados} con saldo a favor</span></div>
            <div><b className="num neutro">{alDia}</b><span>al día</span></div>
          </div>
        )}
        {socios.length === 0 ? (
          <div className="tarjeta vacio">
            Aún no hay socios.
            {esAdmin && <div className="botones"><Link className="btn primario" to="/mas/importar">Importar el Excel</Link><Link className="btn" to="/socios">Añadir socios a mano</Link></div>}
          </div>
        ) : (
          <div className="lista">
            {socios.map(({ s, e }) => (
              <button key={s.id} className={`item estado-${colorEstado(e)} ${e.revisar ? 'revisar' : ''}`} onClick={() => nav(`/socio/${s.id}`)}>
                <div className="cuerpo">
                  <div className="titulo">{s.nombre}</div>
                  <div className="detalle">{e.reparto.pagadoHasta ? `Pagado hasta ${nombreMes(e.reparto.pagadoHasta, true)}` : 'Sin meses pagados'}</div>
                </div>
                <ImporteEstado est={e} cuota={cuota} />
              </button>
            ))}
          </div>
        )}
      </main>
    </>
  )
}
