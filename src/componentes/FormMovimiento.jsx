import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../estado.jsx'
import { Hoja, EntradaEuros, colorEstado } from './ui.jsx'
import { aCentimos, aTexto, euros, hoy, nombreMes, mesActual, sumarMeses, fechaMovimiento, fechaDePago } from '../lib/formato.js'
import { textoEstado } from '../lib/calculo.js'

const TIPOS = [
  { tipo: 'pago', titulo: 'Pago de socio', ico: '👤' },
  { tipo: 'bebida', titulo: 'Bebidas', ico: '🍺' },
  { tipo: 'ingreso', titulo: 'Otro ingreso', ico: '➕' },
  { tipo: 'gasto', titulo: 'Gasto', ico: '➖' }
]
const TITULOS = { pago: 'Pago de socio', ingreso: 'Ingreso', gasto: 'Gasto', ajuste: 'Ajuste de caja', bebida: 'Bebidas' }

// Hoja para crear (params.tipo / params.socioId opcionales) o editar (params.id)
export function HojaMovimiento({ hoja }) {
  const abierta = hoja.es('mov')
  return (
    <Hoja abierta={abierta} titulo={tituloHoja(hoja.actual?.params)} onCerrar={hoja.cerrar}>
      {abierta && <Contenido key={JSON.stringify(hoja.actual.params)} params={hoja.actual.params} hoja={hoja} />}
    </Hoja>
  )
}

function tituloHoja(p = {}) {
  if (p.id) return 'Movimiento'
  if (p.tipo) return TITULOS[p.tipo]
  return 'Añadir'
}

function Contenido({ params, hoja }) {
  const { datos, puedeEditar } = useApp()
  if (params.id) {
    const mov = datos?.movimientos.find((m) => m.id === params.id)
    if (!mov) return <p className="vacio">Este movimiento ya no existe.</p>
    return <Formulario inicial={mov} hoja={hoja} soloLectura={!puedeEditar} />
  }
  if (!params.tipo) {
    return (
      <div className="rejilla">
        {TIPOS.map((t) => (
          <button key={t.tipo} className="boton-tipo" onClick={() => hoja.sustituir('mov', { tipo: t.tipo })}>
            <span className="ico">{t.ico}</span>{t.titulo}
          </button>
        ))}
      </div>
    )
  }
  if (params.tipo === 'pago' && !params.socioId) return <ElegirSocio hoja={hoja} />
  if (params.tipo === 'bebida') return <ElegirBebidas />
  return <Formulario hoja={hoja} nuevoTipo={params.tipo} socioInicial={params.socioId} />
}

function ElegirSocio({ hoja }) {
  const { calc } = useApp()
  const cuota = calc.cuotaActual()
  const socios = useMemo(() => calc.socios
    .filter((s) => calc.esActivo(s))
    .map((s) => ({ s, e: calc.estadoSocio(s) }))
    .sort((a, b) => a.e.saldo - b.e.saldo || a.s.nombre.localeCompare(b.s.nombre)), [calc])
  if (!socios.length) return <p className="vacio">No hay socios activos. Añádelos en Más → Socios.</p>
  return (
    <>
      <p className="sub" style={{ marginTop: -6 }}>¿Quién paga? (primero los que deben)</p>
      <div className="rejilla">
        {socios.map(({ s, e }) => (
          <button key={s.id} className="boton-socio" onClick={() => hoja.sustituir('mov', { tipo: 'pago', socioId: s.id })}>
            <span className={`punto bg-${colorEstado(e)}`} />
            <span className="n">{s.nombre}<br /><span className={`e ${colorEstado(e)}`}>{textoEstado(e)}</span></span>
          </button>
        ))}
      </div>
    </>
  )
}

function Formulario({ inicial, hoja, nuevoTipo, socioInicial, soloLectura }) {
  const { datos, calc, guardarDoc, borrarDoc, avisar, socio: buscarSocio, categoria } = useApp()
  const esBebida = nuevoTipo === 'bebida'
  const tipo = inicial ? inicial.tipo : esBebida ? 'ingreso' : nuevoTipo
  const cuota = calc.cuotaActual()
  const importeInicial = inicial ? calc.importeMov(inicial) : tipo === 'pago' ? cuota : null
  const [importe, setImporte] = useState(importeInicial ? aTexto(importeInicial) : '')
  const [fecha, setFecha] = useState(inicial?.fecha || hoy())
  const [mesPago, setMesPago] = useState(inicial ? inicial.fecha.slice(0, 7) : mesActual())
  const [nota, setNota] = useState(inicial?.nota || '')
  const [socioId, setSocioId] = useState(inicial?.socioId || socioInicial || '')
  const catsTipo = (datos?.categorias || []).filter((c) => !c.borrado && c.tipo === (tipo === 'gasto' ? 'gasto' : 'ingreso') && (c.activa || c.id === inicial?.categoriaId))
    .sort((a, b) => (a.orden || 0) - (b.orden || 0) || a.nombre.localeCompare(b.nombre))
  const bebidas = catsTipo.find((c) => c.nombre.toLowerCase() === 'bebidas')
  const [categoriaId, setCategoriaId] = useState(inicial?.categoriaId || (esBebida ? bebidas?.id : '') || '')
  const [revisar, setRevisar] = useState(!!inicial?.revisar)
  const [notaRevision, setNotaRevision] = useState(inicial?.notaRevision || '')
  const [signo, setSigno] = useState(inicial && tipo === 'ajuste' && inicial.importe < 0 ? -1 : 1)
  const [confirmarBorrar, setConfirmarBorrar] = useState(false)

  const s = socioId ? buscarSocio(socioId) : null
  const est = s ? calc.estadoSocio(s) : null
  const sociosLista = (datos?.socios || []).filter((x) => !x.borrado).sort((a, b) => a.nombre.localeCompare(b.nombre))

  if (soloLectura && inicial) {
    return (
      <div>
        <div className="grande num" style={{ marginBottom: 6 }}>{euros(calc.importeMov(inicial))}</div>
        <div className="sub">{TITULOS[inicial.tipo]} · {fechaMovimiento(inicial)}</div>
        {inicial.socioId && <p>Socio: <b>{buscarSocio(inicial.socioId)?.nombre}</b></p>}
        {inicial.categoriaId && <p>Categoría: <b>{categoria(inicial.categoriaId)?.nombre}</b></p>}
        {inicial.cuotaDe && <p className="sub">Importado del Excel («si» en {nombreMes(inicial.cuotaDe)})</p>}
        {inicial.nota && <p>{inicial.nota}</p>}
        {inicial.revisar && <div className="banner azul"><div className="txt">Por revisar{inicial.notaRevision ? `: ${inicial.notaRevision}` : ''}</div></div>}
      </div>
    )
  }

  if (inicial?.bebidas?.length) return <AvisoBebidas mov={inicial} />

  const cent = aCentimos(importe)
  const valido = cent && cent > 0 && (tipo === 'pago' ? mesPago : fecha) && (tipo !== 'pago' || socioId) && (tipo === 'pago' || tipo === 'ajuste' || categoriaId)

  const guardar = () => {
    if (!valido) return
    const sinCambioImporte = inicial?.cuotaDe && inicial.importe == null && cent === calc.importeMov(inicial)
    const fechaFinal = tipo === 'pago' ? fechaDePago(mesPago, inicial?.fecha) : fecha
    const doc = {
      ...(inicial || {}), // conserva datos extra (líneas de una compra de bebidas, recuento…)
      tipo, fecha: fechaFinal,
      importe: sinCambioImporte ? null : (tipo === 'ajuste' ? signo * cent : cent),
      cuotaDe: sinCambioImporte ? inicial.cuotaDe : null,
      socioId: socioId || null,
      categoriaId: tipo === 'pago' || tipo === 'ajuste' ? null : categoriaId,
      nota: nota.trim().slice(0, 300),
      revisar, notaRevision: revisar ? notaRevision.trim() : ''
    }
    const quien = socioId ? ` · ${buscarSocio(socioId)?.nombre}` : ''
    const cat = doc.categoriaId ? ` · ${categoria(doc.categoriaId)?.nombre}` : ''
    guardarDoc('movimientos', doc, { resumen: `${TITULOS[tipo]} de ${euros(Math.abs(cent))}${quien}${cat} (${fechaMovimiento(doc)})` })
    avisar(inicial ? 'Cambios guardados' : 'Guardado', 'ok')
    hoja.cerrar()
  }

  const borrar = () => {
    borrarDoc('movimientos', inicial.id, `${TITULOS[tipo]} de ${euros(calc.importeMov(inicial))} (${fechaMovimiento(inicial)})`)
    avisar('Movimiento borrado', 'ok')
    hoja.cerrar()
  }

  const chipsMeses = [1, 2, 3, 6, 12]

  return (
    <div>
      {tipo === 'pago' && (
        <div className="item" style={{ padding: '0 0 12px', minHeight: 0, borderBottom: 0, cursor: 'default' }}>
          <div className="cuerpo">
            {inicial ? (
              <select className="input" value={socioId} onChange={(e) => setSocioId(e.target.value)}>
                {sociosLista.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
              </select>
            ) : (
              <div className="medio">{s?.nombre}</div>
            )}
            {est && !inicial && <div className={`sub ${colorEstado(est)}`}>{textoEstado(est)}{est.reparto.pagadoHasta ? ` · pagado hasta ${nombreMes(est.reparto.pagadoHasta, true)}` : ''}</div>}
          </div>
        </div>
      )}

      {tipo === 'ajuste' && (
        <div className="chips">
          <button className={`chip ${signo === 1 ? 'activo' : ''}`} onClick={() => setSigno(1)}>Sobra dinero (+)</button>
          <button className={`chip ${signo === -1 ? 'activo' : ''}`} onClick={() => setSigno(-1)}>Falta dinero (−)</button>
        </div>
      )}

      <label className="campo">
        <span>Importe</span>
        <EntradaEuros valor={importe} onCambio={setImporte} autoFocus={!inicial && tipo !== 'pago'} />
      </label>

      {tipo === 'pago' && cuota > 0 && (
        <div className="chips">
          {chipsMeses.map((n) => (
            <button key={n} className={`chip ${cent === n * cuota ? 'activo' : ''}`} onClick={() => setImporte(aTexto(n * cuota))}>
              {n} {n === 1 ? 'mes' : 'meses'}
            </button>
          ))}
          {est && est.saldo < 0 && (
            <button className={`chip ${cent === -est.saldo ? 'activo' : ''}`} onClick={() => setImporte(aTexto(-est.saldo))}>Toda la deuda</button>
          )}
        </div>
      )}

      {tipo === 'pago' && s && !inicial && cent > 0 && <QueCubre calc={calc} socio={s} importe={cent} />}

      {tipo !== 'pago' && tipo !== 'ajuste' && (
        <>
          <div className="campo"><span>Categoría</span></div>
          <div className="chips" style={{ marginTop: -8 }}>
            {catsTipo.map((c) => (
              <button key={c.id} className={`chip ${categoriaId === c.id ? 'activo' : ''}`} onClick={() => setCategoriaId(c.id)}>{c.nombre}</button>
            ))}
          </div>
        </>
      )}

      {tipo === 'ingreso' && (
        <label className="campo">
          <span>Socio (opcional)</span>
          <select className="input" value={socioId} onChange={(e) => setSocioId(e.target.value)}>
            <option value="">Sin asignar</option>
            {sociosLista.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </select>
        </label>
      )}

      <div className="botones dos" style={{ marginTop: 0 }}>
        {tipo === 'pago' ? (
          <label className="campo">
            <span>Mes</span>
            <select className="input" value={mesPago} onChange={(e) => setMesPago(e.target.value)}>
              {mesesPago(mesPago).map((m) => <option key={m} value={m}>{nombreMes(m)}</option>)}
            </select>
          </label>
        ) : (
          <label className="campo">
            <span>Fecha</span>
            <input className="input" type="date" value={fecha} max="2100-12-31" onChange={(e) => setFecha(e.target.value)} />
          </label>
        )}
        <label className="campo">
          <span>Nota</span>
          <input className="input" value={nota} maxLength={300} placeholder="Opcional" onChange={(e) => setNota(e.target.value)} />
        </label>
      </div>

      {inicial?.recuentoId && <p className="sub" style={{ marginTop: -6 }}>Viene de un recuento de bebidas: si el importe estaba mal, mejor borra el recuento en Bebidas y repítelo.</p>}
      {inicial?.cuotaDe && <p className="sub" style={{ marginTop: -6 }}>Importado del Excel («si» en {nombreMes(inicial.cuotaDe)}): vale una cuota de ese mes.</p>}

      <label className="interruptor">
        <span className={revisar ? 'azul' : ''}>Marcar «por revisar»</span>
        <input type="checkbox" checked={revisar} onChange={(e) => setRevisar(e.target.checked)} />
      </label>
      {revisar && (
        <label className="campo">
          <span>¿Qué hay que revisar?</span>
          <input className="input" value={notaRevision} onChange={(e) => setNotaRevision(e.target.value)} placeholder="Ej.: preguntar a quién corresponde" />
        </label>
      )}

      <div className="botones">
        <button className="btn primario" disabled={!valido} onClick={guardar}>{inicial ? 'Guardar cambios' : 'Guardar'}</button>
        {inicial && !confirmarBorrar && <button className="btn peligro" onClick={() => setConfirmarBorrar(true)}>Borrar movimiento</button>}
        {inicial && confirmarBorrar && (
          <div className="botones dos" style={{ marginTop: 0 }}>
            <button className="btn" onClick={() => setConfirmarBorrar(false)}>No</button>
            <button className="btn peligro" onClick={borrar}>Sí, borrar</button>
          </div>
        )}
      </div>
    </div>
  )
}

// Mes en curso y los 7 años anteriores (y el mes ya guardado, si es más antiguo)
function mesesPago(actual) {
  const lista = []
  for (let i = 0; i < 84; i++) lista.push(sumarMeses(mesActual(), -i))
  if (actual && !lista.includes(actual)) lista.push(actual)
  return lista
}

function QueCubre({ calc, socio, importe }) {
  const { despues, cubre } = calc.simularPago(socio, importe)
  const r = despues.reparto
  const partes = []
  if (cubre.length) partes.push(`Paga ${cubre.length <= 4 ? cubre.map((m) => nombreMes(m, true)).join(', ') : `${nombreMes(cubre[0], true)} … ${nombreMes(cubre[cubre.length - 1], true)} (${cubre.length} meses)`}`)
  if (r.aCuenta) partes.push(`quedan ${euros(r.aCuenta)} a cuenta de ${nombreMes(r.mesACuenta, true)}`)
  if (r.faltaParcial) partes.push(`a ${nombreMes(r.debeLista[0], true)} le faltarán ${euros(r.faltaParcial)}`)
  const despuesTexto = despues.estado === 'debe' ? `Seguirá debiendo ${euros(-despues.saldo)}` : despues.estado === 'aldia' ? 'Queda al día' : `Queda ${textoEstado(despues).toLowerCase()}`
  return <div className="cubre"><b>{partes.join(' · ') || 'No llega a cubrir ningún mes entero'}</b><br /><span className="sub">{despuesTexto}</span></div>
}

function ElegirBebidas() {
  const nav = useNavigate()
  return (
    <div className="rejilla">
      <button className="boton-tipo" onClick={() => nav('/bebidas/recuento', { replace: true })}><span className="ico">🧮</span>Recuento y bote</button>
      <button className="boton-tipo" onClick={() => nav('/bebidas/compra', { replace: true })}><span className="ico">🛒</span>Compra</button>
    </div>
  )
}

function AvisoBebidas({ mov }) {
  const nav = useNavigate()
  const { calc, puedeEditar } = useApp()
  return (
    <div>
      <div className="grande num" style={{ marginBottom: 6 }}>{euros(calc.importeMov(mov))}</div>
      <div className="sub">Compra de bebidas · {fechaMovimiento(mov)} · {mov.bebidas.reduce((s, l) => s + l.uds, 0)} unidades</div>
      {mov.nota && <p>{mov.nota}</p>}
      {puedeEditar && <div className="botones"><button className="btn primario" onClick={() => nav(`/bebidas/compra?id=${mov.id}`, { replace: true })}>Editar la compra</button></div>}
    </div>
  )
}
