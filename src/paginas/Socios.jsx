import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useApp } from '../estado.jsx'
import { Cabecera, Hoja, useHoja, ImporteEstado, colorEstado, MesesSocio, ElegirMes } from '../componentes/ui.jsx'
import { textoEstado } from '../lib/calculo.js'
import { euros, mesActual, nombreMes, fechaMovimiento, plural } from '../lib/formato.js'

export default function Socios() {
  const { calc, puedeEditar } = useApp()
  const nav = useNavigate()
  const hoja = useHoja()
  const cuota = calc.cuotaActual()
  const [ver, setVer] = useState('activos')
  const lista = useMemo(() => calc.socios
    .map((s) => ({ s, e: calc.estadoSocio(s), activo: calc.esActivo(s) }))
    .filter((x) => (ver === 'activos' ? x.activo : !x.activo))
    .sort((a, b) => a.s.nombre.localeCompare(b.s.nombre, 'es')), [calc, ver])

  return (
    <>
      <Cabecera titulo="Socios" atras />
      <main className="contenido">
        <div className="chips">
          <button className={`chip ${ver === 'activos' ? 'activo' : ''}`} onClick={() => setVer('activos')}>Activos</button>
          <button className={`chip ${ver === 'bajas' ? 'activo' : ''}`} onClick={() => setVer('bajas')}>De baja / histórico</button>
        </div>
        {lista.length === 0 ? <p className="vacio">No hay socios aquí.</p> : (
          <div className="lista">
            {lista.map(({ s, e }) => (
              <button key={s.id} className={`item estado-${colorEstado(e)}`} onClick={() => nav(`/socio/${s.id}`)}>
                <div className="cuerpo">
                  <div className="titulo">{s.nombre}</div>
                  <div className="detalle">Alta {nombreMes(calc.altaDe(s), true)}{calc.bajaDe(s) ? ` · baja ${nombreMes(calc.bajaDe(s), true)}` : ''}</div>
                </div>
                <ImporteEstado est={e} cuota={cuota} />
              </button>
            ))}
          </div>
        )}
        {puedeEditar && <div className="botones"><button className="btn" onClick={() => hoja.abrir('socio', {})}>Añadir socio</button></div>}
      </main>
      <HojaSocio hoja={hoja} />
    </>
  )
}

function HojaSocio({ hoja }) {
  const abierta = hoja.es('socio')
  const id = hoja.actual?.params?.id
  return (
    <Hoja abierta={abierta} titulo={id ? 'Editar socio' : 'Nuevo socio'} onCerrar={hoja.cerrar}>
      {abierta && <FormSocio id={id} hoja={hoja} />}
    </Hoja>
  )
}

function FormSocio({ id, hoja }) {
  const { socio, guardarDoc, avisar } = useApp()
  const actual = id ? socio(id) : null
  const [nombre, setNombre] = useState(actual?.nombre || '')
  const [nota, setNota] = useState(actual?.nota || '')
  const [periodos, setPeriodos] = useState(actual?.periodos?.length ? actual.periodos : [{ alta: mesActual(), baja: null }])
  const cambiarPeriodo = (i, campo, v) => setPeriodos(periodos.map((p, j) => (j === i ? { ...p, [campo]: v || null } : p)))
  const valido = nombre.trim() && periodos.every((p) => p.alta && (!p.baja || p.baja >= p.alta))
  const guardar = () => {
    const doc = { ...(actual || {}), nombre: nombre.trim().slice(0, 60), nota: nota.trim(), periodos }
    guardarDoc('socios', doc, { resumen: `${actual ? 'Edita' : 'Alta de'} socio ${doc.nombre}` })
    avisar('Guardado', 'ok')
    hoja.cerrar()
  }
  return (
    <div>
      <label className="campo"><span>Nombre</span><input className="input" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} autoFocus={!actual} /></label>
      {periodos.map((p, i) => (
        <div key={i} className="botones dos" style={{ marginTop: 0 }}>
          <label className="campo"><span>Alta (mes){periodos.length > 1 ? ` · periodo ${i + 1}` : ''}</span><input className="input" type="month" value={p.alta || ''} onChange={(e) => cambiarPeriodo(i, 'alta', e.target.value)} /></label>
          <label className="campo"><span>Último mes (baja)</span><input className="input" type="month" value={p.baja || ''} onChange={(e) => cambiarPeriodo(i, 'baja', e.target.value)} /></label>
        </div>
      ))}
      <p className="sub" style={{ marginTop: -6 }}>Deja la baja vacía si sigue de socio. El mes de baja es el último que paga cuota.</p>
      <label className="campo"><span>Nota</span><input className="input" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Opcional" /></label>
      <div className="botones"><button className="btn primario" disabled={!valido} onClick={guardar}>Guardar</button></div>
    </div>
  )
}

export function FichaSocio() {
  const { id } = useParams()
  const { calc, socio, puedeEditar, guardarDoc, avisar, categoria } = useApp()
  const hoja = useHoja()
  const s = socio(id)
  const [mesBaja, setMesBaja] = useState(mesActual())
  if (!s || s.borrado) return (<><Cabecera titulo="Socio" atras /><main className="contenido"><p className="vacio">No encuentro este socio.</p></main></>)

  const est = calc.estadoSocio(s)
  const cuota = calc.cuotaActual()
  const activo = calc.esActivo(s)
  const color = colorEstado(est)
  const movs = calc.movs.filter((m) => m.socioId === id).slice().reverse()

  const darBaja = () => {
    const periodos = s.periodos.map((p) => ({ ...p }))
    const ultimo = periodos.sort((a, b) => a.alta.localeCompare(b.alta))[periodos.length - 1]
    if (mesBaja < ultimo.alta) return avisar('La baja no puede ser antes del alta', 'error')
    ultimo.baja = mesBaja
    guardarDoc('socios', { ...s, periodos }, { resumen: `Baja de ${s.nombre} (último mes ${nombreMes(mesBaja)})` })
    avisar('Socio dado de baja', 'ok')
    hoja.cerrar()
  }
  const quitarExento = (i) => {
    const x = s.exentos[i]
    guardarDoc('socios', { ...s, exentos: s.exentos.filter((_, j) => j !== i) }, { resumen: `${s.nombre}: vuelve a pagar ${nombreMes(x.desde)}${x.hasta !== x.desde ? ` – ${nombreMes(x.hasta)}` : ''}` })
    avisar('Quitado', 'ok')
  }
  const reactivar = () => {
    const periodos = [...s.periodos, { alta: mesActual(), baja: null }]
    guardarDoc('socios', { ...s, periodos }, { resumen: `Vuelve a ser socio: ${s.nombre} (desde ${nombreMes(mesActual())})` })
    avisar('Socio reactivado', 'ok')
  }

  return (
    <>
      <Cabecera titulo={s.nombre} atras derecha={puedeEditar && <button className="btn chico" onClick={() => hoja.abrir('socio', { id })}>Editar</button>} />
      <main className="contenido">
        <div className={`tarjeta estado-${color}`}>
          <h2>{activo ? 'Estado' : 'De baja'}</h2>
          <div className={`grande num ${color}`}>{est.saldo > 0 ? '+' : ''}{euros(est.saldo)}</div>
          <div className={`medio ${color}`} style={{ fontSize: 18, marginTop: 4 }}>{textoEstado(est)}</div>
          <div className="fila-3">
            <div><div className="etq">Pagado</div><div className="val num">{euros(est.pagado)}</div></div>
            <div><div className="etq">Cuotas</div><div className="val num">{euros(est.devengado)}</div></div>
            <div><div className="etq">Meses</div><div className="val num">{est.mesesDevengados}</div></div>
          </div>
          <div className="sub" style={{ marginTop: 10 }}>
            {s.periodos.map((p, i) => <div key={i}>Alta {nombreMes(p.alta)}{p.baja ? ` · baja tras ${nombreMes(p.baja)}` : ''}</div>)}
            {s.nota && <div>{s.nota}</div>}
          </div>
        </div>

        <div className="tarjeta">
          <h2>Cuotas</h2>
          <div className="linea"><span>Pagado hasta</span><b>{est.reparto.pagadoHasta ? nombreMes(est.reparto.pagadoHasta) : '—'}</b></div>
          {est.reparto.debeLista.length > 0 && (
            <div className="linea"><span>Debe</span><b className="rojo" style={{ textAlign: 'right' }}>{resumirMeses(est.reparto.debeLista)} · {euros(-est.saldo)}</b></div>
          )}
          {est.reparto.aCuenta > 0 && (
            <div className="linea"><span>A cuenta de {nombreMes(est.reparto.mesACuenta)}</span><b className="verde">{euros(est.reparto.aCuenta)}</b></div>
          )}
          {est.reparto.sobrante > 0 && (
            <div className="linea"><span>Saldo a su favor (de baja)</span><b className="verde">{euros(est.reparto.sobrante)}</b></div>
          )}
          <div style={{ marginTop: 12 }}><MesesSocio reparto={est.reparto} /></div>
        </div>

        {(puedeEditar || (s.exentos || []).length > 0) && (
          <div className="tarjeta">
            <h2>Meses sin cuota</h2>
            {(s.exentos || []).length === 0 && <p className="sub" style={{ margin: 0 }}>Si el grupo acuerda que no pague unos meses (sin darlo de baja), apúntalos aquí y no se le cobrarán.</p>}
            {(s.exentos || []).map((x, i) => (
              <div key={i} className="linea">
                <span>{x.desde === x.hasta ? nombreMes(x.desde) : `${nombreMes(x.desde, true)} – ${nombreMes(x.hasta, true)}`}{x.motivo ? <span className="sub"> · {x.motivo}</span> : null}</span>
                {puedeEditar && <button className="btn chico peligro" style={{ minHeight: 32 }} onClick={() => quitarExento(i)}>Quitar</button>}
              </div>
            ))}
            {puedeEditar && <button className="btn" style={{ marginTop: 10 }} onClick={() => hoja.abrir('exento', {})}>Añadir meses sin cuota</button>}
          </div>
        )}

        {puedeEditar && (
          <div className="botones dos" style={{ marginTop: 0, marginBottom: 12 }}>
            {activo && <button className="btn primario" onClick={() => hoja.abrir('mov', { tipo: 'pago', socioId: id })}>Registrar pago</button>}
            {activo
              ? <button className="btn peligro" onClick={() => hoja.abrir('baja', {})}>Dar de baja</button>
              : <button className="btn" onClick={reactivar}>Volver a dar de alta</button>}
          </div>
        )}

        <div className="seccion-titulo"><span>Historial · {plural(movs.length, 'movimiento', 'movimientos')}</span></div>
        {movs.length === 0 ? <p className="vacio">Sin movimientos.</p> : (
          <div className="lista">
            {movs.map((m) => (
              <button key={m.id} className={`item ${m.revisar ? 'revisar' : ''}`} onClick={() => hoja.abrir('mov', { id: m.id })}>
                <div className="cuerpo">
                  <div className="titulo">{m.tipo === 'pago' ? 'Pago' : categoria(m.categoriaId)?.nombre || m.tipo}</div>
                  <div className="detalle">{fechaMovimiento(m)}{m.cuotaDe ? ' · «si» del Excel' : m.nota ? ` · ${m.nota}` : ''}</div>
                </div>
                <div className="importe num">{euros(calc.importeMov(m))}</div>
              </button>
            ))}
          </div>
        )}
      </main>
      <HojaSocio hoja={hoja} />
      <Hoja abierta={hoja.es('exento')} titulo={`Meses sin cuota · ${s.nombre}`} onCerrar={hoja.cerrar}>
        {hoja.es('exento') && <FormExento socio={s} cerrar={hoja.cerrar} />}
      </Hoja>
      <Hoja abierta={hoja.es('baja')} titulo={`Baja de ${s.nombre}`} onCerrar={hoja.cerrar}>
        <p className="sub" style={{ marginTop: 0 }}>A partir del mes siguiente ya no se le cobra cuota ni aparece en la lista. Sus pagos anteriores se conservan y cuentan.</p>
        <label className="campo"><span>Último mes que paga cuota</span><input className="input" type="month" value={mesBaja} onChange={(e) => setMesBaja(e.target.value)} /></label>
        {est.saldo < 0 && <div className="banner"><div className="txt">Ahora mismo debe {euros(-est.saldo)}. La deuda sigue apuntada aunque se dé de baja.</div></div>}
        <div className="botones"><button className="btn peligro" disabled={!mesBaja} onClick={darBaja}>Confirmar baja</button></div>
      </Hoja>
    </>
  )
}

// "oct 2026 – dic 2026 (3)" o la lista si son pocos
function resumirMeses(lista) {
  if (lista.length <= 3) return lista.map((m) => nombreMes(m, true)).join(', ')
  return `${nombreMes(lista[0], true)} … ${nombreMes(lista[lista.length - 1], true)} (${lista.length} meses)`
}

function FormExento({ socio, cerrar }) {
  const { guardarDoc, avisar } = useApp()
  const [desde, setDesde] = useState(mesActual())
  const [hasta, setHasta] = useState(mesActual())
  const [motivo, setMotivo] = useState('')
  const valido = desde && hasta && hasta >= desde
  const guardar = () => {
    const exentos = [...(socio.exentos || []), { desde, hasta, motivo: motivo.trim().slice(0, 80) }].sort((a, b) => a.desde.localeCompare(b.desde))
    guardarDoc('socios', { ...socio, exentos }, { resumen: `${socio.nombre}: sin cuota ${nombreMes(desde)}${hasta !== desde ? ` – ${nombreMes(hasta)}` : ''}${motivo ? ` (${motivo.trim()})` : ''}` })
    avisar('Guardado', 'ok'); cerrar()
  }
  return (
    <div>
      <p className="sub" style={{ marginTop: 0 }}>Sigue siendo socio, pero esos meses no se le cobran. Lo que ya hubiera pagado pasa a los meses siguientes.</p>
      <div className="botones dos" style={{ marginTop: 0 }}>
        <label className="campo"><span>Desde</span><ElegirMes valor={desde} onCambio={(v) => { setDesde(v); if (hasta < v) setHasta(v) }} /></label>
        <label className="campo"><span>Hasta (incluido)</span><ElegirMes valor={hasta} onCambio={setHasta} /></label>
      </div>
      <label className="campo"><span>Motivo (opcional)</span><input className="input" value={motivo} maxLength={80} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: trabaja fuera, acordado en la reunión" /></label>
      <div className="botones"><button className="btn primario" disabled={!valido} onClick={guardar}>Guardar</button></div>
    </div>
  )
}
