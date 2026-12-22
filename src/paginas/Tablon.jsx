import { useMemo, useState } from 'react'
import { useApp } from '../estado.jsx'
import { Cabecera, Hoja, useHoja } from '../componentes/ui.jsx'
import { fechaHora } from '../lib/formato.js'

const ordenar = (a, b) => Number(!!b.fijado) - Number(!!a.fijado) || (b.fecha || 0) - (a.fecha || 0)
const fecha = (t) => (t.fecha ? fechaHora(t.fecha) : '')

// Iconos (sin texto, como se pidió)
const Ico = {
  lapiz: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></svg>,
  papelera: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>,
  ok: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>,
  volver: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>,
  chincheta: <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M15 3 9 9 5 10l9 9 1-4 6-6z" /><path d="M8 16l-4 4" stroke="currentColor" strokeWidth="2" /></svg>
}

export default function Tablon() {
  const { datos, puedeEditar } = useApp()
  const hoja = useHoja()
  const [filtro, setFiltro] = useState('todo')
  const lista = useMemo(() => (datos.tablon || [])
    .filter((t) => !t.borrado)
    .filter((t) => filtro === 'todo' || (filtro === 'avisos' ? t.tipo === 'aviso' : t.tipo === 'duda' && !t.resuelto) || (filtro === 'resueltas' && t.tipo === 'duda' && t.resuelto))
    .sort(ordenar), [datos.tablon, filtro])
  const dudas = (datos.tablon || []).filter((t) => !t.borrado && t.tipo === 'duda' && !t.resuelto).length

  return (
    <>
      <Cabecera titulo="Tablón" />
      <main className="contenido">
        <div className="chips scroll">
          {[['todo', 'Todo'], ['avisos', 'Avisos'], ['dudas', `Dudas${dudas ? ` · ${dudas}` : ''}`], ['resueltas', 'Resueltas']].map(([v, t]) => (
            <button key={v} className={`chip ${filtro === v ? 'activo' : ''}`} onClick={() => setFiltro(v)}>{t}</button>
          ))}
        </div>
        {lista.length === 0 && <p className="vacio">No hay nada {filtro === 'todo' ? 'en el tablón' : 'aquí'}.</p>}
        {lista.map((t) => <TarjetaTablon key={t.id} t={t} onAbrir={() => hoja.abrir('tablon', { id: t.id })} />)}
      </main>
      {puedeEditar && (
        <button className="fab" aria-label="Añadir al tablón" onClick={() => hoja.abrir('tablon', { nuevo: true })}>+</button>
      )}
      <HojaTablon hoja={hoja} />
    </>
  )
}

export function TarjetaTablon({ t, onAbrir }) {
  const duda = t.tipo === 'duda'
  return (
    <button className={`tarjeta nota-tablon ${duda && !t.resuelto ? 'revisar' : ''}`} onClick={onAbrir}>
      <div className="nota-cab">
        <span className={`etiqueta ${duda ? (t.resuelto ? '' : 'azul') : 'ambar'}`}>{duda ? (t.resuelto ? 'Duda resuelta' : 'Duda') : 'Aviso'}</span>
        {t.fijado && <span className="ambar" title="Fijado">{Ico.chincheta}</span>}
        <span className="sub" style={{ marginLeft: 'auto', fontSize: 12 }}>{fecha(t)}</span>
      </div>
      <div className="nota-titulo">{t.titulo}</div>
      {t.texto && <div className="nota-texto">{t.texto}</div>}
      {duda && t.resuelto && t.respuesta && <div className="nota-texto verde">→ {t.respuesta}</div>}
    </button>
  )
}

// Ventana emergente: ver, editar (lápiz) y borrar (papelera)
export function HojaTablon({ hoja }) {
  const { datos, puedeEditar, borrarDoc, avisar } = useApp()
  const abierta = hoja.es('tablon')
  const p = hoja.actual?.params || {}
  const t = p.id ? (datos.tablon || []).find((x) => x.id === p.id && !x.borrado) : null
  const editando = p.nuevo || p.editar
  const [confirmar, setConfirmar] = useState(false)

  const acciones = puedeEditar && t && !editando ? (
    <div className="iconos-hoja">
      {!confirmar ? (
        <>
          <button className="icono" aria-label="Editar" onClick={() => hoja.sustituir('tablon', { id: t.id, editar: true })}>{Ico.lapiz}</button>
          <button className="icono peligro" aria-label="Borrar" onClick={() => setConfirmar(true)}>{Ico.papelera}</button>
        </>
      ) : (
        <>
          <button className="icono" aria-label="No borrar" onClick={() => setConfirmar(false)}>{Ico.volver}</button>
          <button className="icono peligro lleno" aria-label="Confirmar borrado" onClick={() => {
            borrarDoc('tablon', t.id, `Borra del tablón: ${t.titulo}`)
            avisar('Borrado', 'ok'); setConfirmar(false); hoja.cerrar()
          }}>{Ico.papelera}</button>
        </>
      )}
    </div>
  ) : null

  return (
    <Hoja abierta={abierta} titulo={editando ? (p.nuevo ? 'Nuevo' : 'Editar') : t?.tipo === 'duda' ? 'Duda' : 'Aviso'} onCerrar={() => { setConfirmar(false); hoja.cerrar() }} accionDerecha={acciones}>
      {abierta && editando && <FormTablon t={t} hoja={hoja} />}
      {abierta && !editando && t && (
        <div>
          <div className="nota-cab" style={{ marginBottom: 8 }}>
            <span className={`etiqueta ${t.tipo === 'duda' ? (t.resuelto ? '' : 'azul') : 'ambar'}`}>{t.tipo === 'duda' ? (t.resuelto ? 'Duda resuelta' : 'Duda') : 'Aviso'}</span>
            {t.fijado && <span className="ambar">{Ico.chincheta}</span>}
          </div>
          <div className="medio" style={{ fontSize: 20, marginBottom: 8 }}>{t.titulo}</div>
          {t.texto && <p style={{ whiteSpace: 'pre-wrap', marginTop: 0 }}>{t.texto}</p>}
          {t.tipo === 'duda' && t.resuelto && (
            <div className="banner" style={{ background: 'rgba(108,192,122,.1)', borderColor: 'rgba(108,192,122,.5)' }}><div className="txt"><b className="verde">Respuesta</b><br />{t.respuesta || 'Resuelta'}</div></div>
          )}
          <p className="sub">{fecha(t)}{t.autor ? ` · ${t.autor}` : ''}</p>
          {confirmar && <p className="sub rojo">¿Borrar? Pulsa otra vez la papelera para confirmar.</p>}
        </div>
      )}
      {abierta && !editando && !t && <p className="vacio">Ya no existe.</p>}
    </Hoja>
  )
}

function FormTablon({ t, hoja }) {
  const { guardarDoc, avisar, perfil } = useApp()
  const [tipo, setTipo] = useState(t?.tipo || 'aviso')
  const [titulo, setTitulo] = useState(t?.titulo || '')
  const [texto, setTexto] = useState(t?.texto || '')
  const [fijado, setFijado] = useState(!!t?.fijado)
  const [resuelto, setResuelto] = useState(!!t?.resuelto)
  const [respuesta, setRespuesta] = useState(t?.respuesta || '')
  const guardar = () => {
    const doc = {
      ...(t || { fecha: Date.now(), autor: perfil?.nombre || '' }),
      tipo, titulo: titulo.trim().slice(0, 120), texto: texto.trim().slice(0, 4000), fijado,
      resuelto: tipo === 'duda' ? resuelto : false, respuesta: tipo === 'duda' ? respuesta.trim() : ''
    }
    guardarDoc('tablon', doc, { resumen: `${t ? 'Edita' : 'Publica'} en el tablón: ${doc.titulo}` })
    avisar('Guardado', 'ok')
    if (t) hoja.sustituir('tablon', { id: t.id })
    else hoja.cerrar()
  }
  return (
    <div>
      <div className="chips">
        <button className={`chip ${tipo === 'aviso' ? 'activo' : ''}`} onClick={() => setTipo('aviso')}>Aviso</button>
        <button className={`chip ${tipo === 'duda' ? 'activo' : ''}`} onClick={() => setTipo('duda')}>Duda</button>
      </div>
      <label className="campo"><span>Título</span><input className="input" value={titulo} maxLength={120} autoFocus={!t} onChange={(e) => setTitulo(e.target.value)} placeholder={tipo === 'aviso' ? 'Ej.: Cena de Navidad el día 28' : 'Ej.: ¿De quién es este pago?'} /></label>
      <label className="campo"><span>Texto</span><textarea className="input" rows={5} value={texto} maxLength={4000} onChange={(e) => setTexto(e.target.value)} /></label>
      <label className="interruptor"><span>Fijar arriba</span><input type="checkbox" checked={fijado} onChange={(e) => setFijado(e.target.checked)} /></label>
      {tipo === 'duda' && (
        <>
          <label className="interruptor"><span>Resuelta</span><input type="checkbox" checked={resuelto} onChange={(e) => setResuelto(e.target.checked)} /></label>
          {resuelto && <label className="campo"><span>Respuesta</span><textarea className="input" value={respuesta} onChange={(e) => setRespuesta(e.target.value)} placeholder="Ej.: eran 30 € de Alber Vall, ya apuntados" /></label>}
        </>
      )}
      <div className="botones"><button className="btn primario" disabled={!titulo.trim()} onClick={guardar}>Guardar</button></div>
    </div>
  )
}
