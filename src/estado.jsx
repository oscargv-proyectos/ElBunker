import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { obtenerBackend } from './backend/index.js'
import { crearCalculo } from './lib/calculo.js'
import { nuevoId } from './lib/formato.js'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

const VACIO = { socios: [], movimientos: [], cuotas: [], categorias: [], gastosFijos: [], tablon: [], bebidas: [], recuentos: [], config: {} }

export function ProveedorApp({ children }) {
  const [backend, setBackend] = useState(null)
  const [usuario, setUsuario] = useState(undefined) // undefined = cargando
  const [perfil, setPerfil] = useState(undefined)
  const [datos, setDatos] = useState(null)
  const [aviso, setAviso] = useState(null)
  const avisoTimer = useRef(null)

  const avisar = useCallback((texto, tipo = 'info', ms = 2600) => {
    clearTimeout(avisoTimer.current)
    setAviso({ texto, tipo, id: Date.now() })
    avisoTimer.current = setTimeout(() => setAviso(null), ms)
  }, [])

  useEffect(() => {
    obtenerBackend().then((b) => {
      b.onError((e) => {
        const msg = String(e?.code || e?.message || e)
        avisar(msg.includes('permission') ? 'No tienes permiso para ese cambio' : 'Error al sincronizar: ' + msg, 'error', 5000)
      })
      setBackend(b)
    })
  }, [avisar])

  useEffect(() => {
    if (!backend) return
    return backend.onAuth((u) => {
      setUsuario(u)
      if (!u) { setPerfil(null); setDatos(null) }
    })
  }, [backend])

  useEffect(() => {
    if (!backend || !usuario) return
    setPerfil(undefined)
    return backend.onPerfil(usuario.uid, setPerfil)
  }, [backend, usuario])

  const rol = perfil?.rol || null
  const puedeVer = ['admin', 'autorizado', 'socio'].includes(rol)

  useEffect(() => {
    if (!backend || !puedeVer) return
    return backend.sync((d) => setDatos({ ...VACIO, ...d }))
  }, [backend, puedeVer])

  const calc = useMemo(() => crearCalculo(datos || VACIO), [datos])

  // El admin ve cuántas cuentas esperan aprobación
  const [cuentasPendientes, setCuentasPendientes] = useState(0)
  useEffect(() => {
    if (!backend || rol !== 'admin') { setCuentasPendientes(0); return }
    return backend.onPendientes(setCuentasPendientes)
  }, [backend, rol])

  const puedeEditar = rol === 'admin' || rol === 'autorizado'
  const esAdmin = rol === 'admin'

  // ---- Escrituras con registro de cambios ----
  const guardarDoc = useCallback((col, doc, { resumen, accion } = {}) => {
    const id = doc.id || nuevoId()
    const lista = (datos && datos[col]) || []
    const antes = doc.id ? lista.find((x) => x.id === doc.id) || null : null
    const limpio = { ...doc }
    delete limpio.id; delete limpio.actualizadoEn; delete limpio.epoca
    backend.guardar([{ col, id, datos: limpio }], {
      accion: accion || (antes ? 'editar' : 'crear'), coleccion: col, docId: id,
      resumen, antes, despues: limpio
    }, datos?.config?.epoca || 0)
    return id
  }, [backend, datos])

  // Varias escrituras a la vez (un solo registro de cambios). docs: [{ col, doc }]
  const guardarVarios = useCallback((docs, { resumen, accion = 'crear', principal } = {}) => {
    const ops = docs.map(({ col, doc }) => {
      const id = doc.id || nuevoId()
      const limpio = { ...doc }
      delete limpio.id; delete limpio.actualizadoEn; delete limpio.epoca
      return { col, id, datos: limpio }
    })
    const p = ops[principal || 0]
    backend.guardar(ops, { accion, coleccion: p.col, docId: p.id, resumen, antes: null, despues: p.datos }, datos?.config?.epoca || 0)
    return ops.map((o) => o.id)
  }, [backend, datos])

  const borrarDoc = useCallback((col, id, resumen) => {
    const actual = (datos?.[col] || []).find((x) => x.id === id)
    if (!actual) return
    const limpio = { ...actual, borrado: true }
    delete limpio.id; delete limpio.actualizadoEn; delete limpio.epoca
    backend.guardar([{ col, id, datos: limpio }], {
      accion: 'borrar', coleccion: col, docId: id, resumen, antes: actual, despues: null
    }, datos?.config?.epoca || 0)
  }, [backend, datos])

  const guardarConfig = useCallback((cambios, resumen) => {
    backend.guardar([{ col: 'config', id: 'app', datos: cambios }], resumen ? {
      accion: 'editar', coleccion: 'config', docId: 'app', resumen,
      antes: pick(datos?.config, Object.keys(cambios)), despues: cambios
    } : null, datos?.config?.epoca || 0)
  }, [backend, datos])

  const valor = {
    backend, usuario, perfil, rol, puedeVer, puedeEditar, esAdmin,
    datos, cargando: puedeVer && !datos, calc, cuentasPendientes,
    guardarDoc, guardarVarios, borrarDoc, guardarConfig, avisar, aviso,
    categoria: (id) => datos?.categorias.find((c) => c.id === id),
    socio: (id) => datos?.socios.find((s) => s.id === id)
  }
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

function pick(obj, claves) {
  const r = {}
  for (const k of claves) r[k] = obj ? obj[k] ?? null : null
  return r
}
