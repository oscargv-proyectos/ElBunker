export const COLECCIONES = ['socios', 'movimientos', 'cuotas', 'categorias', 'gastosFijos', 'tablon', 'bebidas', 'recuentos']
// colecciones que pueden faltar en copias antiguas
export const COLECCIONES_OPCIONALES = ['bebidas', 'recuentos', 'tablon']

export const CATEGORIAS_BASE = [
  { id: 'cat-bebidas', nombre: 'Venta de bebidas', tipo: 'ingreso', activa: true, orden: 1 },
  { id: 'cat-donaciones', nombre: 'Donaciones', tipo: 'ingreso', activa: true, orden: 2 },
  { id: 'cat-otros-ing', nombre: 'Otros ingresos', tipo: 'ingreso', activa: true, orden: 9 },
  { id: 'cat-alquiler', nombre: 'Alquiler', tipo: 'gasto', activa: true, orden: 1 },
  { id: 'cat-luz', nombre: 'Luz', tipo: 'gasto', activa: true, orden: 2 },
  { id: 'cat-compra-bebida', nombre: 'Bebidas', tipo: 'gasto', activa: true, orden: 3 },
  { id: 'cat-mantenimiento', nombre: 'Mantenimiento', tipo: 'gasto', activa: true, orden: 4 },
  { id: 'cat-devoluciones', nombre: 'Devoluciones', tipo: 'gasto', activa: true, orden: 5 },
  { id: 'cat-otros-gas', nombre: 'Otros gastos', tipo: 'gasto', activa: true, orden: 9 }
]

export const ROLES = {
  admin: 'Administrador',
  autorizado: 'Autorizado',
  socio: 'Socio',
  pendiente: 'Pendiente de aprobar'
}
