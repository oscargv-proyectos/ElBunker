export const firebaseConfigurado = !!(import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID)

let instancia = null
export async function obtenerBackend() {
  if (instancia) return instancia
  if (firebaseConfigurado) {
    const { crearBackendFirebase } = await import('./firebase.js')
    instancia = crearBackendFirebase()
  } else {
    const { crearBackendDemo } = await import('./demo.js')
    instancia = crearBackendDemo()
  }
  return instancia
}
