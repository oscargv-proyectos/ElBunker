import { useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useApp } from '../estado.jsx'
import { Cabecera, SelectorMes, ImporteEstado, colorEstado } from '../componentes/ui.jsx'
import { euros, mesActual, finDeMes, nombreMes } from '../lib/formato.js'

export default function Historico() {
  const { calc, categoria } = useApp()
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const meses = calc.mesesConDatos()
  const mes = sp.get('mes') && meses.includes(sp.get('mes')) ? sp.get('mes') : meses[0] || mesActual()
  const r = useMemo(() => calc.resumenMes(mes), [calc, mes])
  const corte = finDeMes(mes)
  const cuotaMes = calc.cuotaEn(mes)
  const estados = useMemo(() => calc.socios
    .filter((s) => calc.activoEn(s, mes))
    .map((s) => ({ s, e: calc.estadoSocio(s, corte) }))
    .sort((a, b) => a.s.nombre.localeCompare(b.s.nombre, 'es')), [calc, mes, corte])

  const ingresosCat = Object.entries(r.porCategoria).filter(([, v]) => v > 0)
  const gastosCat = Object.entries(r.porCategoria).filter(([, v]) => v < 0)
  const nRevisar = r.movimientos.filter((m) => m.revisar).length

  return (
    <>
      <Cabecera titulo="Histórico" />
      <main className="contenido">
        <SelectorMes meses={meses} valor={mes} onCambio={(m) => setSp({ mes: m }, { replace: true })} />

        <div className={`tarjeta ${calc.cajaConfirmada ? '' : 'revisar'}`}>
          <h2>Caja al cierre de {nombreMes(mes)}</h2>
          {calc.cajaConfirmada ? <div className="grande num">{euros(r.cajaCierre)}</div> : (
            <>
              <div className="grande azul">Pendiente</div>
              <div className="sub azul">Falta el saldo real de caja. Calculado con lo apuntado: <span className="num">{euros(r.cajaCierre)}</span></div>
            </>
          )}
          {calc.inicio && corte < calc.inicio.fecha && <div className="sub">Antes del saldo inicial ({calc.inicio.fecha}): solo orientativo</div>}
          <div className="sub" style={{ marginTop: 4 }}>Cuota de ese mes: {cuotaMes ? euros(cuotaMes) : 'sin definir'}</div>
        </div>

        <div className="tarjeta">
          <h2>Ingresos</h2>
          <div className="linea"><span>Cuotas cobradas</span><span className="num">{euros(r.cuotasCobradas)}</span></div>
          {ingresosCat.map(([id, v]) => <div key={id} className="linea"><span>{categoria(id)?.nombre || 'Sin categoría'}</span><span className="num">{euros(v)}</span></div>)}
          <div className="linea total"><span>Total ingresos</span><span className="num verde">{euros(r.ingresos)}</span></div>
        </div>

        <div className="tarjeta">
          <h2>Gastos</h2>
          {r.fijos.map((c) => <div key={c.fijo.id} className="linea"><span>{c.fijo.nombre} <span className="etiqueta">fijo</span></span><span className="num">{euros(c.importe)}</span></div>)}
          {gastosCat.map(([id, v]) => <div key={id} className="linea"><span>{categoria(id)?.nombre || 'Sin categoría'}</span><span className="num">{euros(-v)}</span></div>)}
          <div className="linea total"><span>Total gastos</span><span className="num rojo">{euros(r.gastos)}</span></div>
          {r.ajustes !== 0 && <div className="linea"><span>Ajustes de caja</span><span className="num">{euros(r.ajustes)}</span></div>}
          <div className="linea total"><span>Resultado del mes</span><span className={`num ${r.resultado >= 0 ? 'verde' : 'rojo'}`}>{euros(r.resultado)}</span></div>
        </div>

        <div className="botones" style={{ marginTop: 0 }}>
          <Link className="btn" to={`/movimientos?mes=${mes}`}>Ver los {r.movimientos.length} movimientos de este mes{nRevisar ? ` (${nRevisar} por revisar)` : ''}</Link>
        </div>

        <div className="seccion-titulo"><span>Socios al cierre del mes</span></div>
        {estados.length === 0 ? <p className="vacio">No había socios activos.</p> : (
          <div className="lista">
            {estados.map(({ s, e }) => (
              <button key={s.id} className={`item estado-${colorEstado(e)}`} onClick={() => nav(`/socio/${s.id}`)}>
                <div className="cuerpo"><div className="titulo">{s.nombre}</div></div>
                <ImporteEstado est={e} cuota={cuotaMes} />
              </button>
            ))}
          </div>
        )}
      </main>
    </>
  )
}
