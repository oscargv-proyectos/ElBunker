import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useApp } from '../estado.jsx'
import { Cabecera, Hoja, useHoja, EntradaEuros } from '../componentes/ui.jsx'
import { crearBebidas, HABITUALES, CAT_VENTA, CAT_COMPRA } from '../lib/bebidas.js'
import { CATEGORIAS_BASE } from '../backend/comun.js'
import { euros, aCentimos, aTexto, hoy, fechaCorta, mesActual, nuevoId, plural } from '../lib/formato.js'

const useBebidas = () => {
  const { datos, calc } = useApp()
  return useMemo(() => crearBebidas(datos, calc), [datos, calc])
}

// Si faltan las categorías de bebidas (datos antiguos), se crean al guardar
function categoriasQueFaltan(datos) {
  return [CAT_VENTA, CAT_COMPRA]
    .filter((id) => !datos.categorias.some((c) => c.id === id))
    .map((id) => ({ col: 'categorias', doc: { ...CATEGORIAS_BASE.find((c) => c.id === id) } }))
}

const textoDif = (d) => (d === 0 ? 'Cuadra' : d > 0 ? `Sobran ${euros(d)}` : `Faltan ${euros(-d)}`)
const colorDif = (d) => (d === 0 ? 'neutro' : d > 0 ? 'verde' : 'rojo')

// ======================= PANTALLA PRINCIPAL =======================
export default function Bebidas() {
  const { puedeEditar, esAdmin, borrarDoc, avisar } = useApp()
  const bb = useBebidas()
  const nav = useNavigate()
  const hoja = useHoja()
  const [rango, setRango] = useState('mes')
  const desde = rango === 'mes' ? `${mesActual()}-01` : rango === 'anio' ? `${mesActual().slice(0, 4)}-01-01` : null
  const est = useMemo(() => bb.estadisticas(desde, null), [bb, desde])
  const { stock } = useMemo(() => bb.esperadoEn(), [bb])
  const maxVend = Math.max(1, ...est.filas.map((f) => f.vendidas))
  const ult = bb.ultimo
  const recSel = hoja.es('recuento') ? bb.recuentos.find((r) => r.id === hoja.actual.params.id) : null

  if (!bb.bebidas.length) {
    return (
      <>
        <Cabecera titulo="Bebidas" />
        <main className="contenido">
          <div className="tarjeta vacio">
            <p style={{ marginTop: 0 }}>Aún no hay bebidas en la lista.</p>
            {puedeEditar ? <Link className="btn primario" to="/bebidas/catalogo">Crear la lista de bebidas</Link> : <p className="sub">Las añadirá el administrador.</p>}
          </div>
        </main>
      </>
    )
  }

  const borrarRecuento = (r) => {
    borrarDoc('recuentos', r.id, `Borra el recuento de bebidas del ${fechaCorta(r.fecha)}`)
    if (r.movimientoId) borrarDoc('movimientos', r.movimientoId, `Borra el ingreso del bote del ${fechaCorta(r.fecha)}`)
    avisar('Recuento borrado', 'ok'); hoja.cerrar()
  }

  return (
    <>
      <Cabecera titulo="Bebidas" derecha={puedeEditar && <Link className="btn chico" to="/bebidas/catalogo">Lista</Link>} />
      <main className="contenido">
        {puedeEditar && (
          <div className="botones dos" style={{ marginTop: 0, marginBottom: 12 }}>
            <button className="btn primario" onClick={() => nav('/bebidas/recuento')}>Recuento y bote</button>
            <button className="btn" onClick={() => nav('/bebidas/compra')}>Compra</button>
          </div>
        )}

        {ult && (
          <div className={`tarjeta estado-${ult.inicial ? 'neutro' : colorDif(ult.diferencia)}`} onClick={() => hoja.abrir('recuento', { id: ult.id })} style={{ cursor: 'pointer' }}>
            <h2>Último recuento · {fechaCorta(ult.fecha)}</h2>
            {ult.inicial ? <div className="medio">Punto de partida</div> : (
              <>
                <div className={`medio ${colorDif(ult.diferencia)}`}>{textoDif(ult.diferencia)}</div>
                <div className="sub">{plural(ult.vendidas || 0, 'bebida vendida', 'bebidas vendidas')} · esperado {euros(ult.esperadoDinero)} · en el bote {euros(ult.dinero)}</div>
              </>
            )}
          </div>
        )}

        <div className="seccion-titulo"><span>Consumo y ganancias</span></div>
        <div className="chips">
          {[['mes', 'Este mes'], ['anio', 'Este año'], ['todo', 'Todo']].map(([v, t]) => (
            <button key={v} className={`chip ${rango === v ? 'activo' : ''}`} onClick={() => setRango(v)}>{t}</button>
          ))}
        </div>
        <div className="tarjeta">
          <div className="fila-3" style={{ marginTop: 0 }}>
            <div><div className="etq">Vendidas</div><div className="val num">{est.vendidas}</div></div>
            <div><div className="etq">Cobrado</div><div className="val num verde">{euros(est.ventas)}</div></div>
            <div><div className="etq">Comprado</div><div className="val num rojo">{euros(est.gastado)}</div></div>
          </div>
          <div className="linea" style={{ marginTop: 10 }}><span>Ganancia de lo vendido</span><b className={`num ${est.gananciaEstimada >= 0 ? 'verde' : 'rojo'}`}>{euros(est.gananciaEstimada)}</b></div>
          <div className="linea"><span>Bote: sobra / falta</span><b className={`num ${colorDif(est.diferencia)}`}>{est.diferencia > 0 ? '+' : ''}{euros(est.diferencia)}</b></div>
          <p className="sub" style={{ marginBottom: 0 }}>
            {est.nRecuentos ? plural(est.nRecuentos, 'recuento', 'recuentos') : 'Sin recuentos en este periodo'}. La ganancia es precio de venta menos lo que costó cada bebida en la tienda (coste medio de las compras).
            {est.sinCoste && ' Hay bebidas sin compras apuntadas: no cuentan en la ganancia.'}
          </p>
        </div>

        {est.filas.length > 0 && (
          <div className="tarjeta">
            <h2>Por bebida</h2>
            {est.filas.map((f) => (
              <div key={f.id} style={{ marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 14 }}>
                  <b>{f.nombre}</b>
                  <span className="num">{f.vendidas} uds{f.ganancia !== null && f.vendidas ? <span className="verde"> · +{euros(f.ganancia)}</span> : ''}</span>
                </div>
                <div className="barra"><i style={{ width: `${(f.vendidas / maxVend) * 100}%` }} /></div>
                <div className="sub" style={{ fontSize: 12 }}>
                  {f.compradas ? `Compradas ${f.compradas} por ${euros(f.gastado)}` : 'Sin compras en el periodo'}
                  {f.costeMedio !== null ? ` · cuesta ${euros(f.costeMedio)} y se vende a ${euros(bb.porId.get(f.id)?.precioVenta || 0)}` : ''}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="seccion-titulo"><span>Inventario esperado</span>{ult && <span className="sub" style={{ textTransform: 'none', letterSpacing: 0 }}>desde el {fechaCorta(ult.fecha)}</span>}</div>
        <div className="lista">
          {bb.bebidas.filter((b) => b.activa || stock[b.id]).map((b) => (
            <div key={b.id} className="item" style={{ cursor: 'default' }}>
              <div className="cuerpo">
                <div className="titulo">{b.nombre}</div>
                <div className="detalle">Se vende a {euros(b.precioVenta)}{bb.costeMedio(b.id) !== null ? ` · cuesta ${euros(bb.costeMedio(b.id))}` : ''}</div>
              </div>
              <div className="importe num">{stock[b.id] || 0} uds</div>
            </div>
          ))}
        </div>
        {!ult && <p className="sub">Haz un primer recuento para fijar lo que hay ahora; a partir de ahí se calcula lo vendido.</p>}

        {bb.recuentos.length > 0 && (
          <>
            <div className="seccion-titulo"><span>Recuentos</span></div>
            <div className="lista">
              {[...bb.recuentos].reverse().slice(0, 24).map((r) => (
                <button key={r.id} className="item" onClick={() => hoja.abrir('recuento', { id: r.id })}>
                  <div className="cuerpo">
                    <div className="titulo">{fechaCorta(r.fecha)}</div>
                    <div className="detalle">{r.inicial ? 'Punto de partida' : `${r.vendidas || 0} vendidas · bote ${euros(r.dinero)}`}</div>
                  </div>
                  {!r.inicial && <div className={`importe num ${colorDif(r.diferencia)}`}>{textoDif(r.diferencia)}</div>}
                </button>
              ))}
            </div>
          </>
        )}
      </main>

      <Hoja abierta={!!recSel} titulo={recSel ? `Recuento del ${fechaCorta(recSel.fecha)}` : ''} onCerrar={hoja.cerrar}>
        {recSel && (
          <div>
            {!recSel.inicial && <div className={`medio ${colorDif(recSel.diferencia)}`} style={{ marginBottom: 8 }}>{textoDif(recSel.diferencia)}</div>}
            <table className="tabla">
              <thead><tr><th>Bebida</th><th className="d">Había</th><th className="d">Quedan</th><th className="d">Vendidas</th></tr></thead>
              <tbody>
                {recSel.lineas.map((l) => (
                  <tr key={l.id}><td>{l.nombre}</td><td className="d num">{recSel.inicial ? '—' : l.esperado}</td><td className="d num">{l.contado}</td><td className={`d num ${l.vendidas < 0 ? 'azul' : ''}`}>{recSel.inicial ? '—' : l.vendidas}</td></tr>
                ))}
              </tbody>
            </table>
            {!recSel.inicial && (
              <>
                <div className="linea" style={{ marginTop: 8 }}><span>Debería haber en el bote</span><b className="num">{euros(recSel.esperadoDinero)}</b></div>
                <div className="linea"><span>Había en el bote</span><b className="num">{euros(recSel.dinero)}</b></div>
              </>
            )}
            {recSel.nota && <p className="sub">{recSel.nota}</p>}
            {recSel.hecho && <p className="sub">Hecho por {recSel.hecho}</p>}
            {(esAdmin || puedeEditar) && recSel.id === ult?.id && (
              <div className="botones"><button className="btn peligro" onClick={() => borrarRecuento(recSel)}>Borrar este recuento (y su ingreso)</button></div>
            )}
          </div>
        )}
      </Hoja>
    </>
  )
}

// ======================= LISTA DE BEBIDAS =======================
export function CatalogoBebidas() {
  const { datos, guardarVarios, avisar } = useApp()
  const bb = useBebidas()
  const hoja = useHoja()
  const cargarHabituales = () => {
    const docs = HABITUALES.filter(([n]) => !bb.bebidas.some((b) => b.nombre.toLowerCase() === n.toLowerCase()))
      .map(([nombre, precioVenta], i) => ({ col: 'bebidas', doc: { id: nuevoId(), nombre, precioVenta, activa: true, orden: i + 1 } }))
    if (!docs.length) return
    guardarVarios([...docs, ...categoriasQueFaltan(datos)], { resumen: `Añade ${docs.length} bebidas habituales` })
    avisar('Bebidas añadidas: cambia o quita las que no uséis', 'ok', 3500)
  }
  return (
    <>
      <Cabecera titulo="Lista de bebidas" atras />
      <main className="contenido">
        {bb.bebidas.length === 0 && (
          <div className="tarjeta">
            <p style={{ marginTop: 0 }}>Empieza con las habituales (todas a 1 € y el agua a 0,50 €) y luego cambia lo que haga falta.</p>
            <button className="btn primario" onClick={cargarHabituales}>Añadir las habituales</button>
          </div>
        )}
        {bb.bebidas.length > 0 && (
          <div className="lista">
            {bb.bebidas.map((b) => (
              <button key={b.id} className="item" onClick={() => hoja.abrir('bebida', { id: b.id })}>
                <div className="cuerpo"><div className="titulo" style={{ opacity: b.activa ? 1 : .5 }}>{b.nombre}</div><div className="detalle">{b.activa ? 'En venta' : 'Ya no se vende'}</div></div>
                <div className="importe num">{euros(b.precioVenta)}</div>
              </button>
            ))}
          </div>
        )}
        <div className="botones"><button className="btn" onClick={() => hoja.abrir('bebida', {})}>Añadir bebida</button></div>
      </main>
      <Hoja abierta={hoja.es('bebida')} titulo={hoja.actual?.params?.id ? 'Editar bebida' : 'Nueva bebida'} onCerrar={hoja.cerrar}>
        {hoja.es('bebida') && <FormBebida id={hoja.actual.params.id} cerrar={hoja.cerrar} />}
      </Hoja>
    </>
  )
}

function FormBebida({ id, cerrar }) {
  const { datos, guardarDoc, guardarVarios, avisar } = useApp()
  const ex = id ? datos.bebidas.find((b) => b.id === id) : null
  const [nombre, setNombre] = useState(ex?.nombre || '')
  const [precio, setPrecio] = useState(ex ? aTexto(ex.precioVenta) : '1,00')
  const cent = aCentimos(precio)
  const guardar = (cambios = {}) => {
    const doc = { ...(ex || { activa: true, orden: 50 }), nombre: nombre.trim().slice(0, 40), precioVenta: cent, ...cambios }
    if (ex) guardarDoc('bebidas', doc, { resumen: `Bebida ${doc.nombre}: ${euros(doc.precioVenta)}${doc.activa ? '' : ' (ya no se vende)'}` })
    else guardarVarios([{ col: 'bebidas', doc }, ...categoriasQueFaltan(datos)], { resumen: `Nueva bebida ${doc.nombre} a ${euros(doc.precioVenta)}` })
    avisar('Guardada', 'ok'); cerrar()
  }
  const valido = nombre.trim() && cent !== null && cent >= 0
  return (
    <div>
      <label className="campo"><span>Nombre</span><input className="input" value={nombre} maxLength={40} autoFocus={!ex} onChange={(e) => setNombre(e.target.value)} /></label>
      <label className="campo"><span>Precio de venta</span><EntradaEuros valor={precio} onCambio={setPrecio} /></label>
      <div className="chips">
        <button className={`chip ${cent === 100 ? 'activo' : ''}`} onClick={() => setPrecio('1,00')}>1 €</button>
        <button className={`chip ${cent === 50 ? 'activo' : ''}`} onClick={() => setPrecio('0,50')}>0,50 €</button>
      </div>
      <div className="botones">
        <button className="btn primario" disabled={!valido} onClick={() => guardar()}>Guardar</button>
        {ex && <button className="btn" disabled={!valido} onClick={() => guardar({ activa: !ex.activa })}>{ex.activa ? 'Ya no se vende (ocultar)' : 'Volver a vender'}</button>}
      </div>
      {ex && <p className="sub">Las bebidas no se borran para no perder las estadísticas: si dejáis de venderla, ocúltala.</p>}
    </div>
  )
}

// Selector de unidades con botones grandes
function Unidades({ valor, onCambio }) {
  return (
    <div className="unidades">
      <button type="button" onClick={() => onCambio(Math.max(0, (valor || 0) - 1))} aria-label="Una menos">−</button>
      <input inputMode="numeric" value={valor ?? ''} onChange={(e) => onCambio(e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value.replace(/\D/g, ''), 10) || 0))} />
      <button type="button" onClick={() => onCambio((valor || 0) + 1)} aria-label="Una más">+</button>
    </div>
  )
}

// ======================= COMPRA =======================
export function CompraBebidas() {
  const { datos, calc, guardarDoc, guardarVarios, avisar } = useApp()
  const bb = useBebidas()
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const ex = sp.get('id') ? calc.movs.find((m) => m.id === sp.get('id')) : null
  const inicialLineas = Object.fromEntries((ex?.bebidas || []).map((l) => [l.id, { uds: l.uds, coste: aTexto(l.coste) }]))
  const [lineas, setLineas] = useState(inicialLineas)
  const [otros, setOtros] = useState(ex?.otros ? aTexto(ex.otros) : '')
  const [fecha, setFecha] = useState(ex?.fecha || hoy())
  const [nota, setNota] = useState(ex?.nota || '')
  const lista = bb.bebidas.filter((b) => b.activa || lineas[b.id])
  const poner = (id, campo, v) => setLineas({ ...lineas, [id]: { ...(lineas[id] || { uds: 0, coste: '' }), [campo]: v } })
  const usadas = Object.entries(lineas).filter(([, l]) => l.uds > 0 || aCentimos(l.coste) > 0)
  const total = usadas.reduce((s, [, l]) => s + (aCentimos(l.coste) || 0), 0) + (aCentimos(otros) || 0)
  const incompletas = usadas.filter(([, l]) => !(l.uds > 0) || !(aCentimos(l.coste) > 0))

  const guardar = () => {
    const lineasDoc = usadas.map(([id, l]) => ({ id, uds: l.uds, coste: aCentimos(l.coste) }))
    const doc = {
      ...(ex || {}), momento: ex?.momento || Date.now(), tipo: 'gasto', fecha, importe: total, cuotaDe: null, socioId: null, categoriaId: CAT_COMPRA,
      nota: nota.trim() || `Compra de bebidas (${lineasDoc.reduce((s, l) => s + l.uds, 0)} uds)`,
      bebidas: lineasDoc, otros: aCentimos(otros) || 0, revisar: ex?.revisar || false, notaRevision: ex?.notaRevision || ''
    }
    const resumen = `Compra de bebidas: ${euros(total)} (${lineasDoc.map((l) => `${l.uds} ${bb.porId.get(l.id)?.nombre}`).join(', ')})`
    if (ex) guardarDoc('movimientos', doc, { resumen })
    else guardarVarios([{ col: 'movimientos', doc }, ...categoriasQueFaltan(datos)], { resumen })
    avisar('Compra guardada', 'ok')
    nav(-1)
  }

  return (
    <>
      <Cabecera titulo={ex ? 'Editar compra' : 'Compra de bebidas'} atras />
      <main className="contenido">
        <p className="sub" style={{ marginTop: 0 }}>Pon las unidades y lo que costó cada bebida en total (lo del ticket). Se apunta como gasto de «Bebidas» y suma al inventario.</p>
        {lista.length === 0 && <p className="vacio">Primero crea la lista de bebidas.</p>}
        <div className="lista">
          {lista.map((b) => {
            const l = lineas[b.id] || { uds: 0, coste: '' }
            const unit = l.uds > 0 && aCentimos(l.coste) > 0 ? Math.round(aCentimos(l.coste) / l.uds) : null
            return (
              <div key={b.id} className="item" style={{ cursor: 'default', flexWrap: 'wrap' }}>
                <div className="cuerpo" style={{ minWidth: '100%' }}>
                  <div className="titulo">{b.nombre}</div>
                  {unit !== null && <div className="detalle">{euros(unit)} cada una · se vende a {euros(b.precioVenta)}</div>}
                </div>
                <Unidades valor={l.uds} onCambio={(v) => poner(b.id, 'uds', v)} />
                <input className="input num coste" inputMode="decimal" placeholder="€ total" value={l.coste} onChange={(e) => poner(b.id, 'coste', e.target.value.replace(/[^\d.,]/g, ''))} />
              </div>
            )
          })}
        </div>
        <label className="campo" style={{ marginTop: 14 }}><span>Otros (hielo, vasos…) · no van al inventario</span><EntradaEuros valor={otros} onCambio={setOtros} /></label>
        <div className="botones dos" style={{ marginTop: 0 }}>
          <label className="campo"><span>Fecha</span><input className="input" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
          <label className="campo"><span>Nota</span><input className="input" value={nota} placeholder="Ej.: Mercadona" onChange={(e) => setNota(e.target.value)} /></label>
        </div>
        <div className="tarjeta" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="sub">Total del gasto</span><span className="grande num" style={{ fontSize: 30 }}>{euros(total)}</span>
        </div>
        {incompletas.length > 0 && <p className="sub rojo">Falta poner unidades o precio en {incompletas.map(([id]) => bb.porId.get(id)?.nombre).join(', ')}.</p>}
        <div className="botones"><button className="btn primario" disabled={!total || incompletas.length > 0 || !fecha} onClick={guardar}>{ex ? 'Guardar cambios' : 'Guardar compra'}</button></div>
      </main>
    </>
  )
}

// ======================= RECUENTO =======================
export function RecuentoBebidas() {
  const { datos, perfil, guardarVarios, avisar } = useApp()
  const bb = useBebidas()
  const nav = useNavigate()
  const [fecha, setFecha] = useState(hoy())
  const [contados, setContados] = useState({})
  const [dinero, setDinero] = useState('')
  const [nota, setNota] = useState('')
  const r = bb.calcularRecuento(fecha, contados, aCentimos(dinero) || 0)
  const pendientesDeContar = r.lineas.filter((l) => !(l.id in contados)).length

  const guardar = () => {
    const idMov = nuevoId()
    const recuento = {
      id: nuevoId(), fecha, momento: Date.now(), inicial: r.inicial,
      lineas: r.lineas.map(({ id, nombre, precio, esperado, contado, vendidas }) => ({ id, nombre, precio, esperado, contado, vendidas })),
      vendidas: r.vendidas, esperadoDinero: r.esperadoDinero, dinero: r.dinero, diferencia: r.diferencia,
      nota: nota.trim(), hecho: perfil?.nombre || '', movimientoId: r.dinero > 0 ? idMov : null
    }
    const docs = [{ col: 'recuentos', doc: recuento }]
    if (r.dinero > 0) {
      docs.push({ col: 'movimientos', doc: {
        id: idMov, tipo: 'ingreso', fecha, importe: r.dinero, cuotaDe: null, socioId: null, categoriaId: CAT_VENTA,
        nota: r.inicial ? 'Dinero del bote (primer recuento)' : `Bote de bebidas · ${r.vendidas} vendidas · ${textoDif(r.diferencia).toLowerCase()}`,
        recuentoId: recuento.id, revisar: false, notaRevision: ''
      } })
    }
    guardarVarios([...docs, ...categoriasQueFaltan(datos)], {
      resumen: r.inicial ? `Primer recuento de bebidas (${r.lineas.reduce((s, l) => s + l.contado, 0)} uds)` : `Recuento de bebidas: ${r.vendidas} vendidas, bote ${euros(r.dinero)} (${textoDif(r.diferencia).toLowerCase()})`
    })
    avisar('Recuento guardado', 'ok')
    nav(-1)
  }

  return (
    <>
      <Cabecera titulo="Recuento y bote" atras />
      <main className="contenido">
        {r.inicial
          ? <div className="banner azul"><div className="txt"><b>Primer recuento.</b> Cuenta lo que hay: será el punto de partida. A partir del siguiente se calcula lo vendido y si cuadra el bote.</div></div>
          : <p className="sub" style={{ marginTop: 0 }}>Cuenta lo que queda de cada bebida. Viene puesto lo que debería haber (recuento del {fechaCorta(r.base.fecha)} más lo comprado después).</p>}

        <label className="campo"><span>Fecha del recuento</span><input className="input" type="date" value={fecha} max={hoy()} onChange={(e) => { setFecha(e.target.value); setContados({}) }} /></label>

        <div className="lista">
          {r.lineas.map((l) => (
            <div key={l.id} className={`item ${l.vendidas < 0 ? 'revisar' : ''}`} style={{ cursor: 'default' }}>
              <div className="cuerpo">
                <div className="titulo">{l.nombre}</div>
                <div className="detalle" style={{ whiteSpace: 'normal' }}>
                  {r.inicial ? `${euros(l.precio)}` : `Debería haber ${l.esperado} · ${l.vendidas >= 0 ? `vendidas ${l.vendidas}` : `sobran ${-l.vendidas}`}`}
                </div>
              </div>
              <Unidades valor={l.contado} onCambio={(v) => setContados({ ...contados, [l.id]: v })} />
            </div>
          ))}
        </div>
        {r.lineas.length === 0 && <p className="vacio">No hay bebidas en la lista.</p>}

        <label className="campo" style={{ marginTop: 16 }}><span>Dinero que hay en el bote</span><EntradaEuros valor={dinero} onCambio={setDinero} /></label>

        {!r.inicial && (
          <div className={`tarjeta estado-${colorDif(r.diferencia)}`}>
            <div className="linea"><span>Bebidas vendidas</span><b className="num">{r.vendidas}</b></div>
            <div className="linea"><span>Debería haber en el bote</span><b className="num">{euros(r.esperadoDinero)}</b></div>
            <div className="linea"><span>Hay en el bote</span><b className="num">{euros(r.dinero)}</b></div>
            <div className="linea total"><span>Resultado</span><b className={`num ${colorDif(r.diferencia)}`}>{textoDif(r.diferencia)}</b></div>
            {r.raras.length > 0 && <p className="sub azul" style={{ marginBottom: 0 }}>Hay más {r.raras.map((l) => l.nombre).join(', ')} de lo que debería: puede faltar apuntar una compra o el recuento anterior estaba mal.</p>}
          </div>
        )}
        <label className="campo"><span>Nota</span><input className="input" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Opcional" /></label>
        <p className="sub">El dinero del bote se apunta como ingreso «Venta de bebidas» y pasa a la caja.{pendientesDeContar ? ` Las bebidas que no toques se guardan con lo que debería haber.` : ''}</p>
        <div className="botones"><button className="btn primario" disabled={!fecha || r.lineas.length === 0} onClick={guardar}>Guardar recuento</button></div>
      </main>
    </>
  )
}
