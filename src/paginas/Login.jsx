import { useState } from 'react'
import { useApp } from '../estado.jsx'

const mensajeError = (e) => {
  const c = String(e?.code || '')
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'Email o contraseña incorrectos'
  if (c.includes('email-already-in-use')) return 'Ese email ya tiene cuenta. Entra con él.'
  if (c.includes('weak-password')) return 'La contraseña debe tener al menos 6 caracteres'
  if (c.includes('invalid-email')) return 'El email no es válido'
  if (c.includes('network')) return 'Sin conexión. Prueba de nuevo.'
  if (c.includes('too-many-requests')) return 'Demasiados intentos. Espera un poco.'
  if (c.includes('operation-not-allowed')) return 'Falta activar «Correo electrónico/contraseña» en Firebase'
  return e?.message || 'No se ha podido entrar'
}

export default function Login() {
  const { backend, avisar } = useApp()
  const [modo, setModo] = useState('entrar') // entrar | crear
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [ver, setVer] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const demo = backend.modo === 'demo'

  const hacer = async (fn) => {
    setOcupado(true)
    try { await fn() } catch (e) { avisar(mensajeError(e), 'error', 4000) } finally { setOcupado(false) }
  }
  const enviar = (e) => {
    e.preventDefault()
    if (modo === 'entrar') hacer(() => backend.login(email, pass))
    else hacer(() => backend.registrar(nombre.trim(), email, pass))
  }
  const recuperar = () => {
    if (!email.trim()) return avisar('Escribe tu email arriba', 'error')
    hacer(async () => { await backend.recuperar(email); avisar('Te hemos enviado un email para cambiarla', 'ok', 4000) })
  }

  return (
    <div className="login">
      <img className="logo-grande" src={import.meta.env.BASE_URL + "logo.png"} alt="El Bunker" />
      <h1>El Bunker</h1>
      <div className="sub">Cuentas del local</div>

      <div className="caja-login">
        <div className="pestanas">
          <button className={modo === 'entrar' ? 'activo' : ''} onClick={() => setModo('entrar')}>Entrar</button>
          <button className={modo === 'crear' ? 'activo' : ''} onClick={() => setModo('crear')}>Crear cuenta</button>
        </div>
        <form onSubmit={enviar}>
          {modo === 'crear' && (
            <label className="campo"><span>Tu nombre</span>
              <input className="input" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" required maxLength={40} placeholder="Como te conocen en el grupo" />
            </label>
          )}
          <label className="campo"><span>Email</span>
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </label>
          <label className="campo"><span>Contraseña{modo === 'crear' ? ' (mínimo 6)' : ''}</span>
            <div style={{ position: 'relative' }}>
              <input className="input" type={ver ? 'text' : 'password'} value={pass} onChange={(e) => setPass(e.target.value)}
                autoComplete={modo === 'crear' ? 'new-password' : 'current-password'} minLength={modo === 'crear' ? 6 : undefined} required={!demo} style={{ paddingRight: 64 }} />
              <button type="button" className="btn chico" style={{ position: 'absolute', right: 6, top: 6, minHeight: 40 }} onClick={() => setVer(!ver)}>{ver ? 'Ocultar' : 'Ver'}</button>
            </div>
          </label>
          <button className="btn primario" disabled={ocupado}>{modo === 'entrar' ? 'Entrar' : 'Crear cuenta'}</button>
          {modo === 'entrar'
            ? <button type="button" className="btn" style={{ marginTop: 10 }} onClick={recuperar}>He olvidado la contraseña</button>
            : <p className="sub">Entrarás como socio (solo ver). Si el administrador tiene activada la aprobación, tendrá que aceptarte primero.</p>}
        </form>

        {demo && (
          <div className="tarjeta" style={{ marginTop: 22 }}>
            <h2>Modo demo · entrar como</h2>
            <div className="botones">
              <button className="btn" onClick={() => hacer(() => backend.entrarDemo('demo-admin'))}>Administrador</button>
              <button className="btn" onClick={() => hacer(() => backend.entrarDemo('demo-autorizado'))}>Autorizado</button>
              <button className="btn" onClick={() => hacer(() => backend.entrarDemo('demo-socio'))}>Socio (solo ver)</button>
            </div>
            <p className="sub">Datos guardados solo en este navegador.</p>
          </div>
        )}
      </div>
    </div>
  )
}

export function Pendiente() {
  const { backend, perfil, avisar } = useApp()
  const [ocupado, setOcupado] = useState(false)
  const pedir = async () => {
    setOcupado(true)
    try { await backend.pedirAcceso(); avisar('Solicitud enviada al administrador', 'ok') } catch (e) { avisar('No se ha podido: ' + (e.message || e), 'error') } finally { setOcupado(false) }
  }
  return (
    <div className="login">
      <img className="logo-grande" src={import.meta.env.BASE_URL + "logo.png"} alt="El Bunker" />
      <h1>Casi listo</h1>
      <div className="caja-login">
        {perfil ? (
          <div className="tarjeta">
            <p style={{ marginTop: 0 }}>Hola, {perfil.nombre}. Tu cuenta está creada. Falta que el administrador la acepte.</p>
            <p className="sub">Cuando lo haga, esta pantalla cambiará sola. No hace falta que vuelvas a entrar.</p>
          </div>
        ) : (
          <div className="tarjeta">
            <p style={{ marginTop: 0 }}>Ahora mismo no tienes acceso a las cuentas.</p>
            <button className="btn primario" disabled={ocupado} onClick={pedir}>Pedir acceso al administrador</button>
          </div>
        )}
        <button className="btn" onClick={() => backend.salir()}>Salir</button>
      </div>
    </div>
  )
}
