import { useState } from 'react'
import { useApp } from '../estado.jsx'
import { Cabecera, Hoja, useHoja, EntradaEuros } from '../componentes/ui.jsx'
import { euros, aCentimos, aTexto, mesActual, nombreMes, hoy, fechaCorta } from '../lib/formato.js'

// ================= CUOTA =================
export function AjustesCuota() {
  const { calc, guardarDoc, borrarDoc, avisar } = useApp()
  const hoja = useHoja()
  const lista = [...calc.cuotas].reverse()
  const actual = calc.cuotaActual()
  return (
    <>
      <Cabecera titulo="Cuota mensual" atras />
      <main className="contenido">
        <div className={`tarjeta ${actual ? '' : 'revisar'}`}>
          <h2>Cuota actual (todos los socios)</h2>
          <div className="grande num">{actual ? euros(actual) : '—'}</div>
          {!actual && <div className="sub azul">Define la cuota para que se calculen los saldos.</div>}
        </div>
        <div className="botones" style={{ marginTop: 0 }}>
          <button className="btn primario" onClick={() => hoja.abrir('cuota', {})}>Cambiar la cuota</button>
        </div>
        <p className="sub">Cada cambio tiene un mes de inicio: los meses anteriores siguen con la cuota que tenían.</p>
        <div className="seccion-titulo"><span>Historial</span></div>
        {lista.length === 0 ? <p className="vacio">Sin cuotas.</p> : (
          <div className="lista">
            {lista.map((c) => (
              <button key={c.id} className="item" onClick={() => hoja.abrir('cuota', { id: c.id })}>
                <div className="cuerpo"><div className="titulo">Desde {nombreMes(c.desde)}</div></div>
                <div className="importe num">{euros(c.importe)}</div>
              </button>
            ))}
          </div>
        )}
      </main>
      <Hoja abierta={hoja.es('cuota')} titulo={hoja.actual?.params?.id ? 'Editar cuota' : 'Nueva cuota'} onCerrar={hoja.cerrar}>
        {hoja.es('cuota') && <FormCuota id={hoja.actual.params.id} cerrar={hoja.cerrar} {...{ calc, guardarDoc, borrarDoc, avisar }} />}
      </Hoja>
    </>
  )
}

function FormCuota({ id, cerrar, calc, guardarDoc, borrarDoc, avisar }) {
  const ex = id ? calc.cuotas.find((c) => c.id === id) : null
  const [imp, setImp] = useState(ex ? aTexto(ex.importe) : '')
  const [desde, setDesde] = useState(ex?.desde || mesActual())
  const cent = aCentimos(imp)
  const guardar = () => {
    const mismoMes = calc.cuotas.find((c) => c.desde === desde && c.id !== id)
    const doc = { id: mismoMes?.id || id || undefined, importe: cent, desde }
    if (!doc.id) delete doc.id
    guardarDoc('cuotas', doc, { resumen: `Cuota de ${euros(cent)} desde ${nombreMes(desde)}` })
    if (mismoMes && id) borrarDoc('cuotas', id, 'Cuota duplicada')
    avisar('Cuota guardada', 'ok'); cerrar()
  }
  return (
    <div>
      <label className="campo"><span>Importe mensual</span><EntradaEuros valor={imp} onCambio={setImp} autoFocus /></label>
      <label className="campo"><span>Desde el mes</span><input className="input" type="month" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
      <div className="botones">
        <button className="btn primario" disabled={!cent || cent <= 0 || !desde} onClick={guardar}>Guardar</button>
        {ex && <button className="btn peligro" onClick={() => { borrarDoc('cuotas', id, `Borra cuota de ${euros(ex.importe)} desde ${nombreMes(ex.desde)}`); avisar('Borrada', 'ok'); cerrar() }}>Borrar este cambio</button>}
      </div>
    </div>
  )
}

// ================= CATEGORÍAS =================
export function AjustesCategorias() {
  const { datos, guardarDoc, avisar } = useApp()
  const hoja = useHoja()
  const [tipo, setTipo] = useState('ingreso')
  const lista = datos.categorias.filter((c) => !c.borrado && c.tipo === tipo).sort((a, b) => Number(b.activa) - Number(a.activa) || (a.orden || 0) - (b.orden || 0) || a.nombre.localeCompare(b.nombre))
  const alternar = (c) => {
    guardarDoc('categorias', { ...c, activa: !c.activa }, { resumen: `${c.activa ? 'Desactiva' : 'Activa'} la categoría ${c.nombre}` })
    avisar(c.activa ? 'Desactivada' : 'Activada', 'ok')
  }
  return (
    <>
      <Cabecera titulo="Categorías" atras />
      <main className="contenido">
        <div className="chips">
          <button className={`chip ${tipo === 'ingreso' ? 'activo' : ''}`} onClick={() => setTipo('ingreso')}>Ingresos</button>
          <button className={`chip ${tipo === 'gasto' ? 'activo' : ''}`} onClick={() => setTipo('gasto')}>Gastos</button>
        </div>
        <div className="lista">
          {lista.map((c) => (
            <div key={c.id} className="item" style={{ cursor: 'default' }}>
              <div className="cuerpo" onClick={() => hoja.abrir('cat', { id: c.id })} style={{ cursor: 'pointer' }}>
                <div className="titulo" style={{ opacity: c.activa ? 1 : .5 }}>{c.nombre}</div>
                <div className="detalle">{c.activa ? 'Toca para renombrar' : 'Desactivada: no sale al añadir'}</div>
              </div>
              <button className="btn chico" onClick={() => alternar(c)}>{c.activa ? 'Desactivar' : 'Activar'}</button>
            </div>
          ))}
        </div>
        <div className="botones"><button className="btn" onClick={() => hoja.abrir('cat', { tipo })}>Nueva categoría</button></div>
        <p className="sub">Las categorías no se borran: al desactivarlas se conservan en los movimientos antiguos.</p>
      </main>
      <Hoja abierta={hoja.es('cat')} titulo="Categoría" onCerrar={hoja.cerrar}>
        {hoja.es('cat') && <FormCat params={hoja.actual.params} cerrar={hoja.cerrar} />}
      </Hoja>
    </>
  )
}

function FormCat({ params, cerrar }) {
  const { datos, guardarDoc, avisar } = useApp()
  const ex = params.id ? datos.categorias.find((c) => c.id === params.id) : null
  const [nombre, setNombre] = useState(ex?.nombre || '')
  const guardar = () => {
    const doc = ex ? { ...ex, nombre: nombre.trim() } : { nombre: nombre.trim(), tipo: params.tipo, activa: true, orden: 5 }
    guardarDoc('categorias', doc, { resumen: ex ? `Renombra la categoría ${ex.nombre} → ${doc.nombre}` : `Nueva categoría de ${params.tipo}: ${doc.nombre}` })
    avisar('Guardada', 'ok'); cerrar()
  }
  return (
    <div>
      <label className="campo"><span>Nombre</span><input className="input" value={nombre} maxLength={40} autoFocus onChange={(e) => setNombre(e.target.value)} /></label>
      <div className="botones"><button className="btn primario" disabled={!nombre.trim()} onClick={guardar}>Guardar</button></div>
    </div>
  )
}

// ================= GASTOS FIJOS =================
export function AjustesFijos() {
  const { calc, categoria } = useApp()
  const hoja = useHoja()
  const mes = mesActual()
  const actual = (f) => {
    const imps = [...(f.importes || [])].sort((a, b) => a.desde.localeCompare(b.desde))
    let i = imps[0]?.importe || 0
    for (const x of imps) if (x.desde <= mes) i = x.importe
    return i
  }
  return (
    <>
      <Cabecera titulo="Gastos fijos" atras />
      <main className="contenido">
        <p className="sub" style={{ marginTop: 0 }}>Se descuentan solos de la caja el día 1 de cada mes mientras estén vigentes. No hace falta apuntarlos.</p>
        {calc.fijos.length === 0 ? <p className="vacio">No hay gastos fijos.</p> : (
          <div className="lista">
            {calc.fijos.map((f) => {
              const vigente = (!f.hasta || f.hasta >= mes) && f.desde <= mes
              return (
                <button key={f.id} className="item" onClick={() => hoja.abrir('fijo', { id: f.id })}>
                  <div className="cuerpo">
                    <div className="titulo" style={{ opacity: vigente ? 1 : .55 }}>{f.nombre}</div>
                    <div className="detalle">{categoria(f.categoriaId)?.nombre} · desde {nombreMes(f.desde, true)}{f.hasta ? ` hasta ${nombreMes(f.hasta, true)}` : ''}</div>
                  </div>
                  <div className="importe num">{euros(actual(f))}</div>
                </button>
              )
            })}
          </div>
        )}
        <div className="botones"><button className="btn" onClick={() => hoja.abrir('fijo', {})}>Nuevo gasto fijo</button></div>
      </main>
      <Hoja abierta={hoja.es('fijo')} titulo="Gasto fijo" onCerrar={hoja.cerrar}>
        {hoja.es('fijo') && <FormFijo id={hoja.actual.params.id} cerrar={hoja.cerrar} />}
      </Hoja>
    </>
  )
}

function FormFijo({ id, cerrar }) {
  const { calc, datos, guardarDoc, borrarDoc, avisar } = useApp()
  const ex = id ? calc.fijos.find((f) => f.id === id) : null
  const cats = datos.categorias.filter((c) => !c.borrado && c.tipo === 'gasto' && (c.activa || c.id === ex?.categoriaId))
  const [nombre, setNombre] = useState(ex?.nombre || '')
  const [categoriaId, setCategoriaId] = useState(ex?.categoriaId || cats[0]?.id || '')
  const [desde, setDesde] = useState(ex?.desde || mesActual())
  const [hasta, setHasta] = useState(ex?.hasta || '')
  const [importes, setImportes] = useState(ex?.importes?.length ? [...ex.importes].sort((a, b) => a.desde.localeCompare(b.desde)) : [])
  const [nuevoImp, setNuevoImp] = useState('')
  const [nuevoDesde, setNuevoDesde] = useState(ex ? mesActual() : '')
  const [borrar, setBorrar] = useState(false)

  const nuevoCent = aCentimos(nuevoImp)
  let finales = importes
  if (nuevoCent > 0) {
    const d = nuevoDesde || desde
    finales = [...importes.filter((x) => x.desde !== d), { importe: nuevoCent, desde: d }].sort((a, b) => a.desde.localeCompare(b.desde))
  }
  const valido = nombre.trim() && categoriaId && desde && finales.length && (!hasta || hasta >= desde)

  const guardar = () => {
    const doc = { ...(ex ? { id } : {}), nombre: nombre.trim(), categoriaId, desde, hasta: hasta || null, importes: finales }
    guardarDoc('gastosFijos', doc, { resumen: `${ex ? 'Edita' : 'Nuevo'} gasto fijo ${doc.nombre}` })
    avisar('Guardado', 'ok'); cerrar()
  }
  return (
    <div>
      <label className="campo"><span>Nombre</span><input className="input" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Alquiler" /></label>
      <label className="campo"><span>Categoría</span>
        <select className="input" value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>{cats.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
      </label>
      <div className="botones dos" style={{ marginTop: 0 }}>
        <label className="campo"><span>Desde</span><input className="input" type="month" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
        <label className="campo"><span>Hasta (vacío = sigue)</span><input className="input" type="month" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
      </div>
      {importes.length > 0 && (
        <div className="tarjeta" style={{ padding: 12 }}>
          <h2>Importes</h2>
          {importes.map((x) => (
            <div key={x.desde} className="linea">
              <span>Desde {nombreMes(x.desde)}</span>
              <span className="num">{euros(x.importe)} {importes.length > 1 && <button className="btn chico peligro" style={{ minHeight: 30, marginLeft: 6 }} onClick={() => setImportes(importes.filter((y) => y.desde !== x.desde))}>✕</button>}</span>
            </div>
          ))}
        </div>
      )}
      <label className="campo"><span>{ex ? 'Nuevo importe (si ha cambiado)' : 'Importe mensual'}</span><EntradaEuros valor={nuevoImp} onCambio={setNuevoImp} /></label>
      {ex && <label className="campo"><span>El nuevo importe se aplica desde</span><input className="input" type="month" value={nuevoDesde} onChange={(e) => setNuevoDesde(e.target.value)} /></label>}
      <div className="botones">
        <button className="btn primario" disabled={!valido} onClick={guardar}>Guardar</button>
        {ex && !borrar && <button className="btn peligro" onClick={() => setBorrar(true)}>Borrar gasto fijo</button>}
        {ex && borrar && <button className="btn peligro" onClick={() => { borrarDoc('gastosFijos', id, `Borra gasto fijo ${ex.nombre}`); avisar('Borrado', 'ok'); cerrar() }}>Sí, borrarlo (cambia los meses pasados). Mejor poner «hasta».</button>}
      </div>
    </div>
  )
}

// ================= CAJA =================
export function AjustesCaja() {
  const { calc, guardarConfig, avisar } = useApp()
  const hoja = useHoja()
  const ini = calc.inicio
  const [imp, setImp] = useState(ini ? aTexto(ini.importe) : '')
  const [fecha, setFecha] = useState(ini?.fecha || hoy())
  const cent = aCentimos(imp)
  const guardar = () => {
    guardarConfig({ saldoInicial: { importe: cent, fecha } }, `Saldo inicial de caja: ${euros(cent)} a ${fechaCorta(fecha)}`)
    avisar('Caja confirmada', 'ok')
  }
  return (
    <>
      <Cabecera titulo="Caja" atras />
      <main className="contenido">
        <div className={`tarjeta ${calc.cajaConfirmada ? '' : 'revisar'}`}>
          <h2>Saldo de caja hoy</h2>
          {calc.cajaConfirmada ? <div className="grande num">{euros(calc.caja())}</div> : (
            <>
              <div className="grande azul">Pendiente</div>
              <div className="sub azul">Calculado con lo apuntado: <span className="num">{euros(calc.caja())}</span> (sin bebidas ni el dinero real)</div>
            </>
          )}
        </div>

        <div className="tarjeta">
          <h2>Saldo inicial (dinero contado)</h2>
          <p className="sub" style={{ marginTop: 0 }}>Cuenta el dinero que hay en la caja y apúntalo con la fecha del recuento. La caja se calcula desde ahí: los movimientos de esa fecha o anteriores ya están dentro de lo contado.</p>
          <label className="campo"><span>Dinero contado</span><EntradaEuros valor={imp} onCambio={setImp} /></label>
          <label className="campo"><span>Fecha del recuento</span><input className="input" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
          <button className="btn primario" disabled={cent === null || cent < 0 || !fecha} onClick={guardar}>{ini ? 'Actualizar saldo inicial' : 'Confirmar caja'}</button>
        </div>

        <div className="tarjeta">
          <h2>Ajuste de caja</h2>
          <p className="sub" style={{ marginTop: 0 }}>Si al contar la caja sobra o falta dinero, apunta un ajuste: queda en el registro y no toca lo anterior.</p>
          <button className="btn" onClick={() => hoja.abrir('mov', { tipo: 'ajuste' })}>Apuntar ajuste</button>
        </div>
      </main>
    </>
  )
}
