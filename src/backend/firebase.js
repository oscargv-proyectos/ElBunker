// Backend real: Firebase Auth + Firestore con caché persistente.
// Sincronización incremental: solo se descargan los documentos cambiados desde la última vez
// (campo actualizadoEn), para no gastar lecturas del plan gratuito.
import { initializeApp } from 'firebase/app'
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  signOut, sendPasswordResetEmail, updateProfile
} from 'firebase/auth'
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc,
  onSnapshot, query, where, getDocsFromCache, getDocsFromServer, getDocs, getDoc, writeBatch,
  serverTimestamp, Timestamp, orderBy, limit, startAfter
} from 'firebase/firestore'
import { COLECCIONES } from './comun.js'

const cfg = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
}

export function crearBackendFirebase() {
  const app = initializeApp(cfg)
  const auth = getAuth(app)
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
  })
  const LS = 'bunker.sync.'
  let errorCb = () => {}
  let usuarioActual = null // { uid, nombre }

  const limpiar = (obj) => {
    const r = {}
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined) continue
      if (v instanceof Timestamp) r[k] = v.toMillis()
      else r[k] = v
    }
    return r
  }

  // ---------------- Autenticación ----------------
  const api = {
    modo: 'firebase',
    onError(cb) { errorCb = cb },

    onAuth(cb) {
      return onAuthStateChanged(auth, (u) => {
        cb(u ? { uid: u.uid, email: u.email } : null)
      })
    },
    async login(email, pass) { await signInWithEmailAndPassword(auth, email.trim(), pass) },
    async salir() { await signOut(auth) },
    async recuperar(email) { await sendPasswordResetEmail(auth, email.trim()) },

    async registrar(nombre, email, pass) {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), pass)
      await updateProfile(cred.user, { displayName: nombre })
      const uid = cred.user.uid
      const [arranque, registroCfg] = await Promise.all([getDoc(doc(db, 'config', 'arranque')), getDoc(doc(db, 'config', 'registro'))])
      const sinAprobar = registroCfg.exists() && registroCfg.data().aprobar === false
      const b = writeBatch(db)
      if (!arranque.exists()) {
        // Primer usuario: administrador
        b.set(doc(db, 'usuarios', uid), { nombre, email: email.trim(), rol: 'admin', creadoEn: serverTimestamp() })
        b.set(doc(db, 'config', 'arranque'), { admin: uid, fecha: serverTimestamp() })
      } else {
        b.set(doc(db, 'usuarios', uid), { nombre, email: email.trim(), rol: sinAprobar ? 'socio' : 'pendiente', creadoEn: serverTimestamp() })
      }
      await b.commit()
    },

    // Si alguien se quedó sin ficha (se le quitó el acceso), vuelve a pedirlo
    async pedirAcceso() {
      const u = auth.currentUser
      const b = writeBatch(db)
      b.set(doc(db, 'usuarios', u.uid), { nombre: u.displayName || u.email, email: u.email, rol: 'pendiente', creadoEn: serverTimestamp() })
      await b.commit()
    },

    onPerfil(uid, cb) {
      return onSnapshot(doc(db, 'usuarios', uid), (s) => {
        const p = s.exists() ? { uid, ...limpiar(s.data()) } : null
        if (p) usuarioActual = { uid, nombre: p.nombre || p.email || 'Usuario' }
        cb(p)
      }, () => cb(null))
    },

    // ---------------- Sincronización de datos ----------------
    sync(cb) {
      const mapas = Object.fromEntries(COLECCIONES.map((c) => [c, new Map()]))
      let config = {}
      let epoca = Number(localStorage.getItem(LS + 'epoca') || 0)
      const unsubs = []
      let vivo = true
      let emitTimer = null

      const emitir = () => {
        clearTimeout(emitTimer)
        emitTimer = setTimeout(() => {
          if (!vivo) return
          const datos = { config }
          for (const c of COLECCIONES) {
            datos[c] = [...mapas[c].values()].filter((d) => (d.epoca || 0) === (config.epoca || 0))
          }
          cb(datos)
        }, 30)
      }
      api._mapas = mapas
      api._emitir = emitir

      const escuchar = (c) => {
        const ultimo = Number(localStorage.getItem(LS + c) || 0)
        const q = query(collection(db, c), where('actualizadoEn', '>', Timestamp.fromMillis(ultimo)))
        const un = onSnapshot(q, { includeMetadataChanges: false }, (snap) => {
          let max = Number(localStorage.getItem(LS + c) || 0)
          for (const ch of snap.docChanges()) {
            if (ch.type === 'removed') continue // un doc pendiente de sello deja de cumplir el filtro un instante
            const d = ch.doc.data({ serverTimestamps: 'estimate' })
            mapas[c].set(ch.doc.id, { id: ch.doc.id, ...limpiar(d) })
            if (!ch.doc.metadata.hasPendingWrites && d.actualizadoEn) max = Math.max(max, d.actualizadoEn.toMillis())
          }
          localStorage.setItem(LS + c, String(max))
          emitir()
        }, (e) => errorCb(e))
        unsubs.push(un)
      }

      const recargarTodo = async (nuevaEpoca) => {
        for (const c of COLECCIONES) {
          const snap = await getDocsFromServer(collection(db, c))
          mapas[c].clear()
          let max = 0
          snap.forEach((s) => {
            const d = s.data({ serverTimestamps: 'estimate' })
            mapas[c].set(s.id, { id: s.id, ...limpiar(d) })
            if (d.actualizadoEn) max = Math.max(max, d.actualizadoEn.toMillis())
          })
          localStorage.setItem(LS + c, String(max))
        }
        epoca = nuevaEpoca
        localStorage.setItem(LS + 'epoca', String(epoca))
        emitir()
      }

      ;(async () => {
        // 1) Lo que haya en el móvil (gratis y sin conexión)
        for (const c of COLECCIONES) {
          try {
            const snap = await getDocsFromCache(collection(db, c))
            snap.forEach((s) => mapas[c].set(s.id, { id: s.id, ...limpiar(s.data({ serverTimestamps: 'estimate' })) }))
          } catch { /* caché vacía */ }
        }
        try {
          const s = await getDocsFromCache(collection(db, 'config'))
          s.forEach((d) => { if (d.id === 'app') config = limpiar(d.data()) })
        } catch { /* nada */ }
        if (!vivo) return
        emitir()
        // 2) Configuración en vivo (un solo documento)
        unsubs.push(onSnapshot(doc(db, 'config', 'app'), (s) => {
          config = s.exists() ? limpiar(s.data({ serverTimestamps: 'estimate' })) : {}
          const e = Number(config.epoca || 0)
          if (e !== epoca && !s.metadata.fromCache) {
            recargarTodo(e).catch((err) => errorCb(err))
          }
          emitir()
        }, (e) => errorCb(e)))
        // 3) Solo los cambios
        for (const c of COLECCIONES) escuchar(c)
      })()

      return () => { vivo = false; unsubs.forEach((u) => u()) }
    },

    // ---------------- Escrituras ----------------
    // ops: [{ col, id, datos }]  · reg: { accion, coleccion, docId, resumen, antes, despues }
    guardar(ops, reg, epocaActual = 0) {
      const b = writeBatch(db)
      for (const op of ops) {
        const datos = { ...op.datos, epoca: epocaActual, actualizadoEn: serverTimestamp() }
        delete datos.id
        if (op.col === 'config') {
          delete datos.epoca
          b.set(doc(db, 'config', op.id), datos, { merge: true })
        } else {
          b.set(doc(db, op.col, op.id), datos)
          // actualización optimista en memoria
          if (api._mapas?.[op.col]) api._mapas[op.col].set(op.id, { id: op.id, ...op.datos, epoca: epocaActual, actualizadoEn: Date.now() })
        }
      }
      if (reg) b.set(doc(collection(db, 'registro')), registro(reg))
      api._emitir?.()
      // Sin conexión la promesa no se resuelve hasta sincronizar: no la esperamos
      b.commit().catch((e) => errorCb(e))
    },

    // ---------------- Administración ----------------
    async listarUsuarios() {
      const s = await getDocs(collection(db, 'usuarios'))
      return s.docs.map((d) => ({ uid: d.id, ...limpiar(d.data()) }))
    },
    async actualizarUsuario(uid, datos, reg) {
      const b = writeBatch(db)
      b.set(doc(db, 'usuarios', uid), datos, { merge: true })
      if (reg) b.set(doc(collection(db, 'registro')), registro(reg))
      await b.commit()
    },
    async borrarUsuario(uid, reg) {
      const b = writeBatch(db)
      b.delete(doc(db, 'usuarios', uid))
      if (reg) b.set(doc(collection(db, 'registro')), registro(reg))
      await b.commit()
    },
    // Aprobación de cuentas nuevas
    async leerAprobar() {
      const d = await getDoc(doc(db, 'config', 'registro'))
      return !(d.exists() && d.data().aprobar === false)
    },
    async cambiarAprobar(aprobar) {
      const b = writeBatch(db)
      b.set(doc(db, 'config', 'registro'), { aprobar })
      await b.commit()
    },
    // Cuentas esperando aprobación (solo el admin)
    onPendientes(cb) {
      return onSnapshot(query(collection(db, 'usuarios'), where('rol', '==', 'pendiente')), (s) => cb(s.size), () => cb(0))
    },

    async leerRegistro(cursor = null, n = 40) {
      let q = query(collection(db, 'registro'), orderBy('fecha', 'desc'), limit(n))
      if (cursor) q = query(collection(db, 'registro'), orderBy('fecha', 'desc'), startAfter(cursor), limit(n))
      const s = await getDocs(q)
      return {
        items: s.docs.map((d) => ({ id: d.id, ...limpiar(d.data({ serverTimestamps: 'estimate' })) })),
        cursor: s.docs.length === n ? s.docs[s.docs.length - 1] : null
      }
    },

    // Reemplaza todos los datos de las cuentas (restaurar copia o importar Excel).
    async reemplazarTodo(datos, reg, epocaActual = 0, progreso = () => {}) {
      const nuevaEpoca = Date.now()
      const escrituras = []
      for (const c of COLECCIONES) {
        const s = await getDocsFromServer(collection(db, c))
        s.forEach((d) => escrituras.push({ tipo: 'borrar', ref: d.ref }))
        for (const item of datos[c] || []) {
          const { id, ...resto } = item
          delete resto.actualizadoEn
          escrituras.push({ tipo: 'poner', ref: doc(db, c, id), datos: { ...resto, epoca: nuevaEpoca } })
        }
      }
      const total = escrituras.length
      for (let i = 0; i < total; i += 400) {
        const b = writeBatch(db)
        for (const w of escrituras.slice(i, i + 400)) {
          if (w.tipo === 'borrar') b.delete(w.ref)
          else b.set(w.ref, { ...w.datos, actualizadoEn: serverTimestamp() })
        }
        await b.commit()
        progreso(Math.min(1, (i + 400) / total))
      }
      const b = writeBatch(db)
      const cfgNueva = { ...(datos.config || {}), epoca: nuevaEpoca, actualizadoEn: serverTimestamp() }
      delete cfgNueva.id
      b.set(doc(db, 'config', 'app'), cfgNueva)
      if (reg) b.set(doc(collection(db, 'registro')), registro(reg))
      await b.commit()
    }
  }

  function registro(reg) {
    const quitarSellos = (o) => {
      if (!o) return null
      const r = { ...o }
      delete r.actualizadoEn; delete r.epoca
      return JSON.parse(JSON.stringify(r))
    }
    return {
      fecha: serverTimestamp(),
      uid: auth.currentUser?.uid || '',
      usuario: usuarioActual?.nombre || auth.currentUser?.email || '',
      accion: reg.accion,
      coleccion: reg.coleccion || '',
      docId: reg.docId || '',
      resumen: reg.resumen || '',
      antes: quitarSellos(reg.antes),
      despues: quitarSellos(reg.despues)
    }
  }

  return api
}
