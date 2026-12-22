# El Bunker — cuentas del local

App web instalable en el móvil (PWA) para llevar las cuotas, bebidas, gastos y la caja del local.
React + Vite, Firebase (Authentication + Firestore, plan gratuito Spark) y despliegue en Vercel.

Sin configurar Firebase arranca en **modo demo**, cargada con los datos reales del Excel antiguo (cuota de 30 €), que se guardan solo en el navegador.

> El archivo `src/backend/datosExcel.json` lleva los nombres y pagos reales del grupo. Si subes el proyecto a un repositorio **público** de GitHub, bórralo antes (la demo dejará de funcionar sin él) o deja el repositorio privado. Y despliega siempre con las variables de Firebase puestas en Vercel: sin ellas, la web pública mostraría la demo con esos datos.

---

## 1. Probarla en tu ordenador

Necesitas Node.js 20 o superior.

```bash
npm install
npm run dev
```

Abre la dirección que te indica (normalmente http://localhost:5173). Sin el archivo `.env.local` funciona en modo demo con los datos del Excel: en la pantalla de entrada tienes botones para entrar como Administrador, Autorizado o Socio.

---

## 2. Crear el proyecto de Firebase

1. Entra en https://console.firebase.google.com con tu cuenta de Google y pulsa **Crear un proyecto**.
   - Nombre: `el-bunker` (o el que quieras).
   - Google Analytics: **desactívalo** (no hace falta).
2. **Authentication** (menú izquierdo → Compilación → Authentication) → **Comenzar** → pestaña **Método de inicio de sesión**:
   - Activa **Correo electrónico/contraseña** (solo el primer interruptor, sin el enlace por email). No hace falta ningún otro proveedor.
3. **Firestore Database** → **Crear base de datos**:
   - Ubicación: una de Europa, por ejemplo `europe-southwest1 (Madrid)` o `eur3 (Europa)`. **No se puede cambiar después.**
   - Modo: **producción**.
4. Pestaña **Reglas** de Firestore (y cada vez que actualices la app, por si han cambiado): borra lo que haya, pega el contenido completo del archivo `firestore.rules` de este proyecto y pulsa **Publicar**.
5. **Configuración del proyecto** (rueda dentada arriba a la izquierda) → **Tus apps** → icono web `</>`:
   - Apodo: `El Bunker`. **No** marques Firebase Hosting.
   - Copia los valores del bloque `firebaseConfig` (apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId).
6. Para probar en local con Firebase: copia `.env.example` como `.env.local` y rellena los valores:

   ```
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=el-bunker-xxxx.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=el-bunker-xxxx
   VITE_FIREBASE_STORAGE_BUCKET=el-bunker-xxxx.firebasestorage.app
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```

   Estos valores no son secretos (van dentro de la app que descarga el navegador). La seguridad la ponen las reglas de Firestore.

---

## 3. Desplegar en Vercel

1. Sube el proyecto a un repositorio de GitHub (por ejemplo `oscargv-proyectos/el-bunker`). El `.gitignore` ya deja fuera `node_modules`, `dist` y `.env.local`.
2. En https://vercel.com → **Add New… → Project** → importa el repositorio.
   - Framework Preset: **Vite** (lo detecta solo). Build: `npm run build`. Output: `dist`.
3. Despliega **Environment Variables** y añade las seis variables `VITE_FIREBASE_...` con los mismos valores del paso 2.5.
4. Pulsa **Deploy**. Al terminar tendrás una dirección del tipo `https://el-bunker.vercel.app`.
5. De vuelta en Firebase → Authentication → **Configuración** → **Dominios autorizados** → **Agregar dominio** → pon tu dominio de Vercel (`el-bunker.vercel.app`, sin `https://`).

Cada vez que subas cambios a GitHub, Vercel vuelve a desplegar solo. Si cambias `firestore.rules`, vuelve a pegarlas en la consola de Firebase (o usa `firebase deploy --only firestore:rules` si tienes Firebase CLI).

---

## 4. Primer arranque (por este orden)

1. **Crea tu cuenta el primero**: abre la app → **Con email** → **Crear cuenta**. El primer usuario que se registra queda como **administrador** de forma automática. Hazlo justo después de desplegar, antes de pasar el enlace a nadie.
2. **Importa el Excel**: Más → Importar el Excel antiguo → elige el archivo → la cuota viene puesta a 30 € desde 2020 → revisa la vista previa → Importar. Si en el futuro sube la cuota, añade el cambio en Más → Cuota mensual indicando el mes desde el que se aplica.
3. **Caja**: cuenta el dinero real y ponlo en Más → Caja (saldo inicial). Hasta entonces la caja sale en azul como «Pendiente».
4. **Socios**: Más → Usuarios → **Enviar el enlace a los socios**. Cada uno pulsa «Crear cuenta» y pone su nombre, email y contraseña.
5. **Aprobar**: cuando alguien se registra, sale un punto azul en «Más». En Más → Usuarios lo aceptas como socio (solo ver), autorizado (apunta pagos) o administrador. Si prefieres que entren directamente como socios sin aprobar, desactiva «Tengo que aprobarlas» en esa misma pantalla.
6. **Primera copia**: Más → Copias de seguridad → Hacer copia ahora.

### Instalarla en el móvil
- **Android (Chrome)**: abre la dirección → menú ⋮ → **Instalar aplicación** (o «Añadir a pantalla de inicio»).
- **iPhone (Safari)**: abre la dirección → botón Compartir → **Añadir a pantalla de inicio**.

---

## 5. Cómo funciona

### Roles
| Rol | Puede |
|---|---|
| Administrador | Todo: aprobar cuentas, roles, copias, restaurar, importar |
| Autorizado | Ver y modificar las cuentas: pagos, ingresos, gastos, socios, cuota, categorías, gastos fijos y caja |
| Socio | Solo ver |

Los permisos se aplican en el servidor con `firestore.rules`, no solo en la pantalla. Para cambiar de administrador: da «administrador» a la otra persona y después quítatelo a ti (la app no deja quedarse sin ninguno).

### Cálculos
- Los saldos no se guardan: se calculan siempre a partir de los movimientos. Si corriges un movimiento antiguo, se recalcula todo lo posterior y el cambio queda en el registro.
- Saldo de un socio = lo pagado − las cuotas de cada mes en que ha estado de alta (con la cuota vigente ese mes).
- Los pagos no van ligados a un mes: todo lo pagado se reparte entre los meses **del más antiguo al más nuevo**. Si alguien debe 3 meses y paga 2, quedan pagados los 2 primeros que debía. Lo que sobra cubre los meses siguientes, y si no llega a una cuota entera queda **a cuenta** y se suma al próximo pago (100 € con cuota de 30 € = 3 meses + 10 € a cuenta; si luego paga 50 €, cubre 2 meses más).
- En la ficha del socio se ve «pagado hasta», qué meses debe, lo que tiene a cuenta y una cuadrícula de meses por año. Al registrar un pago, la app avisa de qué meses va a cubrir.
- La cuota tiene historial con un mes de inicio; antes de la primera cuota definida se aplica esa primera.
- Los gastos fijos (alquiler) se descuentan solos el día 1 de cada mes mientras estén vigentes.
- Caja = saldo inicial contado + todo lo que entra y sale después de esa fecha.
- Los pagos importados del Excel valen «una cuota de ese mes»: si cambias la cuota de una época, se recalculan.

### Tablón
Avisos para los socios y dudas por resolver (las dudas del Excel antiguo se publican aquí al importarlo). Sale en Inicio y en Más → Tablón. Al tocar una entrada se abre en una ventana con el **lápiz** (editar) y la **papelera** (borrar; se confirma pulsándola otra vez). El botón **+** de abajo a la derecha añade una nueva. Se puede fijar arriba, y las dudas se marcan como resueltas con su respuesta. Los socios solo lo ven.

### Meses sin cuota
En la ficha del socio, **Añadir meses sin cuota** (desde, hasta y motivo): sigue siendo socio pero esos meses no se le cobran. En la cuadrícula salen rayados. Si ya los tenía pagados, ese dinero pasa a los meses siguientes.

### Bebidas
Pestaña **Bebidas** (también desde el botón «+»):
- **Lista**: las bebidas con su precio de venta (1 € y el agua 0,50 € por defecto). Se pueden añadir, cambiar de precio u ocultar.
- **Compra**: unidades y coste de cada bebida según el ticket, más «otros» (hielo, vasos…). Se apunta como gasto de la categoría «Bebidas» y suma al inventario.
- **Recuento y bote**: se cuenta lo que queda de cada bebida y el dinero del bote. Vendidas = lo del recuento anterior + lo comprado − lo que queda. La app compara lo que debería haber en el bote (vendidas × precio) con lo contado y dice si **cuadra, sobra o falta**. El dinero del bote entra en la caja como ingreso «Venta de bebidas». El primer recuento solo fija el punto de partida.
- **Estadísticas** (este mes, este año o todo): unidades vendidas por bebida, lo cobrado, lo comprado, la ganancia (precio de venta − coste medio en la tienda) y lo que ha sobrado o faltado en el bote.

### Datos (Firestore)
| Colección | Contenido |
|---|---|
| `socios` | nombre, nota, `periodos: [{alta, baja}]`, `exentos: [{desde, hasta, motivo}]` (meses `AAAA-MM`) |
| `movimientos` | tipo (`pago`, `ingreso`, `gasto`, `ajuste`), fecha, importe en céntimos, socio, categoría, nota, `revisar`; las compras de bebidas llevan `bebidas: [{id, uds, coste}]` |
| `cuotas` | importe en céntimos, `desde: 'AAAA-MM'` |
| `categorias` | nombre, tipo (ingreso/gasto), activa |
| `gastosFijos` | nombre, categoría, desde, hasta, `importes: [{importe, desde}]` |
| `tablon` | avisos y dudas: tipo, título, texto, fecha, autor, fijado, resuelta, respuesta |
| `bebidas` | nombre, precio de venta en céntimos, en venta (sí/no) |
| `recuentos` | fecha, líneas (había, quedan, vendidas), bote esperado y contado, diferencia |
| `config/app` | saldo inicial de caja, fecha de la última copia |
| `registro` | quién, cuándo, qué, valor anterior y nuevo (no se puede editar ni borrar) |
| `usuarios` | nombre, email, rol |
| `config/registro` | si las cuentas nuevas necesitan aprobación |

### Plan gratuito
El plan Spark da 50.000 lecturas y 20.000 escrituras al día. La app guarda los datos en el móvil (funciona sin conexión y sincroniza al volver) y solo descarga lo que ha cambiado desde la última vez, así que un grupo de 30 personas queda muy por debajo del límite.

### Copias de seguridad
Más → Copias de seguridad genera un Excel (para leer) y un JSON (para restaurar). En el móvil se abre el menú de compartir para guardarlos en Drive, WhatsApp o el correo. Si pasan más de 3 meses sin copia, el administrador ve un aviso al abrir la app. Restaurar sustituye los datos de las cuentas (no toca usuarios ni el registro de cambios).

### Botón atrás
El botón atrás del móvil navega dentro de la app y cierra las ventanas abiertas. En Inicio muestra «Pulsa otra vez atrás para salir». En iPhone la app instalada no tiene botón atrás: se usan las flechas de la propia app.

---

## Estructura
```
firestore.rules          reglas de seguridad
src/backend/             Firebase y modo demo
src/lib/calculo.js       saldos, caja e histórico
src/lib/importarExcel.js lectura del Excel antiguo
src/lib/copias.js        copias, restauración e importación
src/paginas/             pantallas
public/                  iconos y logo
```
