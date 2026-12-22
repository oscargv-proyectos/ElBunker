// Backend de demostración: todo en el navegador (localStorage), sin Firebase.
// Arranca con los datos reales del Excel.
import { COLECCIONES } from './comun.js'
import { nuevoId } from '../lib/formato.js'
import excel from './datosExcel.json'

const memoria = {}
const ls = {
  get: (k) => { try { return localStorage.getItem(k) } catch { return memoria[k] ?? null } },
  set: (k, v) => { try { localStorage.setItem(k, v) } catch { memoria[k] = v } }
}

const CLAVE = 'bunker.demo.v6'
const SESION = 'bunker.demo.sesion'

// Datos reales importados del Excel (cuota de 30 € desde 2020)
function datosEjemplo() {
  const t = Date.now()
  const sello = (o) => ({ ...o, actualizadoEn: t, epoca: 0 })
  return {
    socios: excel.socios.map(sello), movimientos: excel.movimientos.map(sello), cuotas: excel.cuotas.map(sello),
    categorias: excel.categorias.map(sello), gastosFijos: excel.gastosFijos.map(sello), tablon: excel.tablon.map(sello),
    bebidas: [], recuentos: [],
    config: { saldoInicial: null, ultimaCopia: null, epoca: 0 },
    usuarios: [
      { uid: 'demo-admin', nombre: 'Administrador (demo)', email: 'admin@demo', rol: 'admin' },
      { uid: 'demo-autorizado', nombre: 'Autorizado (demo)', email: 'autorizado@demo', rol: 'autorizado' },
      { uid: 'demo-socio', nombre: 'Socio (demo)', email: 'socio@demo', rol: 'socio' },
      { uid: 'demo-nuevo', nombre: 'Persona nueva (demo)', email: 'nuevo@demo', rol: 'pendiente' }
    ],
    aprobar: true,
    registro: []
  }
}

export function crearBackendDemo() {
  let estado
  try { estado = JSON.parse(ls.get(CLAVE)) } catch { estado = null }
  if (!estado) estado = datosEjemplo()
  const guardarLS = () => ls.set(CLAVE, JSON.stringify(estado))
  guardarLS()

  const authSubs = new Set()
  const dataSubs = new Set()
  const perfilSubs = new Set()
  let sesion = null
  try { sesion = JSON.parse(ls.get(SESION)) } catch { sesion = null }

  const usuarioAuth = () => (sesion ? { uid: sesion.uid, email: sesion.email || null } : null)
  const perfil = () => (sesion ? estado.usuarios.find((u) => u.uid === sesion.uid) || null : null)
  const notificarAuth = () => { authSubs.forEach((cb) => cb(usuarioAuth())); notificarPerfil() }
  const notificarPerfil = () => perfilSubs.forEach((cb) => cb(perfil()))
  const datos = () => {
    const d = { config: estado.config }
    for (const c of COLECCIONES) d[c] = (estado[c] || []).filter((x) => (x.epoca || 0) === (estado.config.epoca || 0))
    return d
  }
  const notificarDatos = () => { const d = datos(); dataSubs.forEach((cb) => cb(d)) }
  const setSesion = (s) => { sesion = s; ls.set(SESION, JSON.stringify(s)); notificarAuth() }

  const reg = (r) => {
    if (!r) return
    const p = perfil()
    estado.registro.unshift({
      id: nuevoId(), fecha: Date.now(), uid: p?.uid || '', usuario: p?.nombre || '', accion: r.accion,
      coleccion: r.coleccion || '', docId: r.docId || '', resumen: r.resumen || '',
      antes: r.antes ? JSON.parse(JSON.stringify(r.antes)) : null,
      despues: r.despues ? JSON.parse(JSON.stringify(r.despues)) : null
    })
    estado.registro = estado.registro.slice(0, 500)
  }
  const exigir = (roles) => {
    const p = perfil()
    if (!p || !roles.includes(p.rol)) throw new Error('No tienes permiso para hacer esto')
  }

  const espera = () => new Promise((r) => setTimeout(r, 150))

  return {
    modo: 'demo',
    onError() {},
    onAuth(cb) { authSubs.add(cb); cb(usuarioAuth()); return () => authSubs.delete(cb) },
    onPerfil(uid, cb) { perfilSubs.add(cb); cb(perfil()); return () => perfilSubs.delete(cb) },

    async entrarDemo(uid) { await espera(); setSesion({ uid }) },
    async login(email) {
      await espera()
      const u = estado.usuarios.find((x) => x.email && x.email.toLowerCase() === email.trim().toLowerCase())
      if (!u) throw new Error('En la demo usa los botones de abajo o un usuario registrado aquí')
      setSesion({ uid: u.uid, email: u.email })
    },
    async salir() { setSesion(null) },
    async recuperar() { await espera() },
    async registrar(nombre, email) {
      await espera()
      if (estado.usuarios.some((u) => u.email === email.trim())) throw new Error('Ese email ya está registrado')
      const uid = 'u-' + nuevoId()
      estado.usuarios.push({ uid, nombre, email: email.trim(), rol: estado.aprobar === false ? 'socio' : 'pendiente' })
      guardarLS(); setSesion({ uid, email })
    },
    async pedirAcceso() {
      if (!sesion || perfil()) return
      estado.usuarios.push({ uid: sesion.uid, nombre: sesion.email || 'Usuario', email: sesion.email || '', rol: 'pendiente' })
      guardarLS(); notificarPerfil()
    },
    sync(cb) { dataSubs.add(cb); setTimeout(() => cb(datos()), 0); return () => dataSubs.delete(cb) },

    guardar(ops, r) {
      const p = perfil()
      const soloSaldo = ops.every((o) => o.col === 'config' && Object.keys(o.datos).every((k) => k === 'saldoInicial'))
      exigir(ops.some((o) => o.col === 'config') && !soloSaldo ? ['admin'] : ['admin', 'autorizado'])
      void p
      for (const op of ops) {
        if (op.col === 'config') {
          estado.config = { ...estado.config, ...op.datos }
          continue
        }
        if (!estado[op.col]) estado[op.col] = []
        const lista = estado[op.col]
        const i = lista.findIndex((x) => x.id === op.id)
        const doc = { ...op.datos, id: op.id, epoca: estado.config.epoca || 0, actualizadoEn: Date.now() }
        if (i >= 0) lista[i] = doc
        else lista.push(doc)
      }
      reg(r); guardarLS(); notificarDatos()
    },

    async listarUsuarios() { exigir(['admin']); await espera(); return estado.usuarios.map((u) => ({ ...u })) },
    async actualizarUsuario(uid, d, r) {
      exigir(['admin'])
      const u = estado.usuarios.find((x) => x.uid === uid)
      Object.assign(u, d); reg(r); guardarLS(); notificarPerfil()
    },
    async borrarUsuario(uid, r) {
      exigir(['admin'])
      estado.usuarios = estado.usuarios.filter((x) => x.uid !== uid); reg(r); guardarLS(); notificarPerfil()
    },
    async leerAprobar() { return estado.aprobar !== false },
    async cambiarAprobar(v) { exigir(['admin']); estado.aprobar = v; guardarLS() },
    onPendientes(cb) {
      const f = () => cb(estado.usuarios.filter((u) => u.rol === 'pendiente').length)
      perfilSubs.add(f); f(); return () => perfilSubs.delete(f)
    },
    async leerRegistro(cursor = 0, n = 40) {
      await espera()
      const items = estado.registro.slice(cursor, cursor + n)
      return { items, cursor: cursor + n < estado.registro.length ? cursor + n : null }
    },
    async reemplazarTodo(nuevos, r, _e, progreso = () => {}) {
      exigir(['admin'])
      const epoca = Date.now()
      for (const c of COLECCIONES) estado[c] = (nuevos[c] || []).map((x) => ({ ...x, epoca, actualizadoEn: Date.now() }))
      estado.config = { ...(nuevos.config || {}), epoca }
      reg(r); progreso(1)
      try { guardarLS() } catch (e) { throw new Error('No cabe en el almacenamiento del navegador: ' + e.message) }
      notificarDatos()
    },
    async reiniciarDemo() { estado = datosEjemplo(); guardarLS(); notificarDatos(); notificarPerfil() }
  }
}
