# Rikuy · Frontend (login, registro, configuración del hogar e inicio)

React + TypeScript (Vite). Diseño responsivo:
- **Celular:** una columna, la mascota se monta sobre la tarjeta.
- **Laptop (≥ 960 px):** dos columnas, panel verde con la mascota a la izquierda y el formulario a la derecha.

## Cómo ejecutarlo

```bash
npm install
npm run dev
```

Abre la URL que aparece (por defecto http://localhost:5173).
Para probarlo en tu celular dentro de la misma red WiFi: `npm run dev -- --host`.

## Estructura

```
src/
  App.tsx                      # Flujo: Login → Registro → Configuración del hogar → Inicio
  types.ts                     # Tipos: Distrito, Hogar, ambientes
  data/distritos.ts            # ⚠️ Lista de distritos con riesgo DE EJEMPLO
  pages/HomeSetup.tsx          # Configuración del hogar (3 pasos + confirmación)
  pages/HomeSetup.css
  components/CasaIlustrada.tsx # Casa en corte (SVG) que se pinta según el estado de cada ambiente
  utils/mision.ts              # Reglas de "Rikuy te guía": elige la misión de hoy
  services/mision.ts           # Gemma (vía backend) solo redacta el mensaje; si falla, texto de las reglas
  utils/impacto.ts             # "Tu impacto": criaderos eliminados y galería antes/después (localStorage)
  pages/Impact.tsx             # Pantalla de impacto con el comparador antes/después
  pages/Dashboard.tsx          # Inicio: riesgo, revisar mi casa, ambientes, racha, accesos
  pages/Dashboard.css
  data/ambientes.ts            # Catálogo de ambientes (nombre, pista, ícono)
  pages/inspeccion/Inspection.tsx  # Ciclo de inspección (parte 1: elegir ambiente y tomar la foto)
  pages/inspeccion/Inspection.css
  components/DotStepper.tsx    # Puntos de los 4 pasos del ciclo
  data/mascotas.ts             # Poses de la mascota nueva (lupa, ok, duda, checklist)
  utils/foto.ts                # Reduce la foto y la deja lista para enviar a Gemma
  pages/inspeccion/AnalysisStep.tsx  # Paso 2: análisis, cajas sobre la foto y hallazgos
  services/analisis.ts         # Envía la foto al backend, valida la respuesta y modo demo
  pages/inspeccion/ActionPlanStep.tsx  # Paso 3: plan de acción con checklist
  pages/inspeccion/VerifyStep.tsx  # Paso 4: verificación antes/después
  utils/progreso.ts            # Marca ambientes limpios o con hallazgos y calcula la racha
  data/inundacion.ts           # Zonas y recomendaciones del modo casa inundada
  data/acciones.ts             # Reglas para armar las tareas (tapar, lavar, voltear, eliminar)
docs/CONTRATO_ANALISIS.md      # Qué envía el frontend y qué espera del backend (análisis de fotos)
docs/CONTRATO_ALERTAS.md       # Qué espera el frontend del backend (alertas por distrito)
docs/CONTRATO_PANEL.md         # Qué espera el frontend del backend (panel para promotores)
.env.example                   # URL del backend de análisis
  pages/Alerts.tsx             # Alertas de tu zona (riesgo, tendencia, recordatorios)
  pages/Alerts.css
  services/alertas.ts          # Pide la alerta del distrito al backend (o modo demo)
  utils/recordatorios.ts       # Frecuencia de revisión según el riesgo
  pages/panel/CommunityPanel.tsx  # Panel para promotores (resumen, mapa, zonas, gráfico, acciones)
  pages/panel/ZoneMap.tsx      # Mapa esquemático de zonas
  pages/panel/ReportsChart.tsx # Gráfico de criaderos por semana
  pages/panel/Panel.css
  services/panel.ts            # Pide los datos del panel al backend (o modo demo)
  pages/ForgotPassword.tsx     # Recuperar contraseña (pide el correo y confirma el envío)
  utils/navegacion.ts          # Historial: el botón atrás del celular vuelve a la pantalla anterior
  utils/sesion.ts              # Sesión recordada (Recordarme) o solo de esta pestaña
  pages/Profile.tsx            # Mi perfil: datos, hogar, avance, reiniciar y borrar datos
  pages/Profile.css
  components/ConfirmDialog.tsx # Ventana de confirmación accesible
  pages/FeverHelp.tsx          # ¿Alguien tiene fiebre? (signos de alarma, mapa, Línea 113)
  pages/FeverHelp.css
  data/signosAlarma.ts         # Signos de alarma del Minsa y datos de la Línea 113
  components/Stepper.tsx       # Indicador de pasos
  components/MascotBubble.tsx  # Mascota con globo de diálogo
  components/DistrictPicker.tsx # Buscador de distritos (teclado y búsqueda sin tildes)
  pages/Login.tsx              # Inicio de sesión
  pages/Register.tsx           # Registro (nombre, correo, contraseña y confirmación)
  pages/Auth.css               # Estilos compartidos, mobile-first + versión laptop
  components/AuthLayout.tsx    # Estructura común (hero con mascota + tarjeta)
  components/Field.tsx         # Campos de texto y de contraseña
  utils/validation.ts          # Reglas de validación (correo, mínimo de caracteres)
  components/Logo.tsx          # Logo de Rikuy (SVG)
  components/ShieldBadge.tsx   # Escudo con zancudo tachado (SVG)
  components/HousesBackground.tsx  # Colinas y casitas (SVG)
  assets/mascota.png           # Mascota
```

## Conectar con Firebase

En `src/App.tsx`, reemplaza el `onLogin` simulado por:

```ts
import { signInWithEmailAndPassword } from 'firebase/auth'
// ...
onLogin={async ({ email, password }) => {
  await signInWithEmailAndPassword(auth, email, password)
}}
```

Para el registro, en el `onRegister` de `src/App.tsx`:

```ts
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth'
// ...
onRegister={async ({ name, email, password }) => {
  const cred = await createUserWithEmailAndPassword(auth, email, password)
  await updateProfile(cred.user, { displayName: name })
}}
```

Si `onLogin` u `onRegister` lanzan un error, la pantalla muestra el mensaje "No pudimos iniciar sesión…".

## ⚠️ Riesgo por distrito: reemplazar antes de la demo

Los niveles de riesgo en `src/data/distritos.ts` son de ejemplo y la tarjeta lo dice
("Datos de ejemplo…"). Reemplácenlos con los datos de dengue por distrito del CDC-Minsa
y cambien `FUENTE_RIESGO` por la fuente real (por ejemplo, "Según datos abiertos del CDC-Minsa, SE 48").

## Datos del hogar

Al terminar la configuración, `onComplete` recibe un objeto `Hogar` (distrito, personas,
niños, adultos mayores y ambientes). Por ahora se guarda en `localStorage`; en `App.tsx`
está marcado dónde guardarlo en Firestore.

## Progreso de la casa (Inicio)

El Inicio lee un objeto `Progreso` (estado de cada ambiente, hallazgos pendientes,
fecha de la última revisión y racha de semanas). Por ahora se guarda en `localStorage`
con la clave `rikuy:progreso`; lo actualizará el ciclo de inspección.

Para probar el Inicio con datos, pega esto en la consola del navegador y recarga:

```js
localStorage.setItem('rikuy:progreso', JSON.stringify({
  estados: { patio: 'limpio', azotea: 'hallazgos', cocina: 'limpio' },
  pendientes: { azotea: 2 },
  ultimaRevision: new Date().toISOString(),
  racha: 2,
}))
```

## ¿Alguien tiene fiebre?

- Los signos de alarma están en `src/data/signosAlarma.ts`, tomados de las páginas del Minsa en gob.pe.
  Revísenlos contra la norma técnica vigente antes de la demo.
- El mapa usa Google Maps embebido (sin clave de API): muestra "establecimiento de salud" en el
  distrito de la familia o, si comparte su ubicación, cerca de ella. Google decide qué lugares
  aparecen; más adelante se puede usar el registro oficial de establecimientos (RENIPRESS).
- La ubicación del navegador solo funciona en `https://` o en `localhost`.

## Ciclo de inspección

Versión actual: **ciclo completo (4 de 4)**.

1. **Inspección guiada** ✅ — elegir ambiente y tomar o subir la foto.
2. **Análisis con IA** ✅ — pantalla de análisis y resultados (con modo demo hasta que el backend esté listo).
3. **Plan de acción** ✅ — una tarea por recipiente detectado, según el objeto y su estado.
4. **Verificación** ✅ — foto "después", comparación antes/después y cierre que actualiza el Inicio.

La foto se reduce a 1280 px y se convierte a JPEG (`utils/foto.ts`). El objeto resultante
incluye `base64`, que es lo que se enviará al modelo en la parte 2.
En celular, "Toma una foto" abre la cámara trasera; en laptop abre el selector de archivos.

## Conectar el backend de análisis (paso 2 del ciclo)

El frontend no llama al modelo directamente. Envía la foto al endpoint del backend y muestra
lo que responda. El formato acordado está en `docs/CONTRATO_ANALISIS.md`.

- **Sin backend todavía:** funciona en **modo demo** con un resultado de ejemplo, y la pantalla lo avisa.
- **Con backend:** copien `.env.example` como `.env`, pongan la URL en `VITE_ANALISIS_URL`
  y reinicien `npm run dev`.

Si el backend no manda cajas (`caja`), la pantalla igual muestra la lista numerada de hallazgos.

## Plan de acción (paso 3 del ciclo)

Las tareas se arman en el frontend con reglas simples (`src/data/acciones.ts`), sin volver a llamar al modelo:
- Llantas → vaciar y guardar bajo techo (o eliminar).
- Botellas, latas, cachivaches → eliminar.
- Floreros y macetas → cambiar el agua y lavar.
- Baldes, tinas, tanques → con agua: vaciar, escobillar y tapar; destapado: tapar o voltear; incierto: revisar de cerca.

El orden va de lo más urgente (con agua) a lo menos (incierto). El botón "Listo" se activa cuando
todas las tareas están marcadas. Revisen los textos con material oficial del Minsa antes de la demo.

## Verificación y progreso (paso 4 del ciclo)

- La foto "después" se envía al mismo endpoint de análisis con `contexto: "verificacion"`.
  El frontend decide: sin hallazgos `con_agua`/`destapado` → corregido; solo `incierto` → la persona confirma;
  si queda alguno → "Todavía hay algo por corregir".
- En **modo demo**, la verificación siempre sale corregida (la pantalla lo avisa).
- Al terminar, `utils/progreso.ts` marca el ambiente como limpio, guarda la fecha de revisión y actualiza
  la racha (semanas seguidas con al menos una revisión). El Inicio lo muestra al volver.
- "Lo haré después" en el plan guarda el ambiente como "N por corregir".
- Si el análisis no encuentra nada, el botón "Marcar como limpio" cierra el ciclo directamente.
- Por ahora el progreso se guarda en el navegador (`localStorage`); en `App.tsx` está marcado dónde
  guardarlo en el backend.

## Casa inundada

Reutiliza el mismo ciclo de 4 pasos (`Inspection` con `modo="inundacion"`), con:
- 5 zonas propias: patio y charcos, techo y azotea, desagües y canaletas, pisos, frente y alrededores.
- Pistas y consejos de foto pensados para después de la lluvia.
- El análisis se envía con `contexto: "inundacion"` (ver el contrato).
- Recomendaciones extra en el plan: sacar el agua estancada y destapar desagües y canaletas.
- No cambia el estado de los ambientes del Inicio: es una revisión aparte, con su propio cierre.

## Alertas de tu zona

- Se abre con la **campanita** del Inicio (con punto rojo si hay alerta activa) o con "Ver alertas de mi zona".
- Muestra el nivel de riesgo, la tendencia de casos, una explicación y la frecuencia de recordatorios
  (alto: cada 3 días; medio y bajo: una vez por semana, en `utils/recordatorios.ts`).
- **Sin backend:** modo demo con datos de ejemplo según el riesgo del distrito (+32 %, +8 %, -5 %),
  y la pantalla lo avisa. **Con backend:** pongan la URL en `VITE_ALERTAS_URL` (ver `docs/CONTRATO_ALERTAS.md`).
- Las notificaciones que llegan con la app cerrada son tarea del backend.

## Panel para la comunidad (promotores de salud)

- Se abre desde el login ("¿Eres promotor de salud? Entra al panel comunitario")
  o directo con `#panel` al final de la URL (útil para la demo en laptop).
- Incluye: tarjetas de resumen, mapa esquemático de zonas, zonas a priorizar con detalle,
  gráfico de criaderos por semana (con tooltip) y acciones rápidas (programar visitas, descargar CSV).
- **Sin backend:** datos de ejemplo con zonas genéricas ("Sector 1 · Norte"…), marcados como tales.
  **Con backend:** URL en `VITE_PANEL_URL` (ver `docs/CONTRATO_PANEL.md`).
- El mapa es **esquemático** (posiciones aproximadas), no un mapa geográfico.
- Las visitas programadas se guardan por ahora en el navegador.
- Las opciones Zonas, Reportes, Visitas y Equipos del menú están marcadas como "Pronto".

## Revisión de calidad (emulada)

Se recorrieron todas las pantallas con datos largos (nombre y distrito extensos) en:
320×568, 360×740, 390×844, horizontal 740×360 y laptop 1366×768, revisando desbordes horizontales,
textos cortados, botones con área táctil menor a 44 px y errores en consola. También se probó la carga con
3G lenta (400 kbps, 400 ms): el login aparece en ~3 s y antes se ve una pantalla de carga.

Pendiente: probar en celulares reales (Android de gama baja y iPhone), con la cámara real y conexión real.

## Mi perfil

- Se abre desde el menú de usuario del Inicio ("Mi perfil").
- Muestra nombre, correo, datos del hogar (con botón Editar), avance (ambientes limpios, racha,
  última revisión, recordatorios) y opciones de cuenta.
- **Reiniciar mi avance:** pide confirmación; vuelve los ambientes a "Sin revisar" y la racha a cero,
  sin tocar los datos del hogar.
- **Borrar mis datos de este dispositivo:** pide confirmación; borra hogar, avance, usuario y visitas
  del navegador.
- El nombre y el correo se guardan en el navegador (`rikuy:usuario`) mientras no haya backend.

## Navegación, sesión y recuperar contraseña

**Botón atrás del celular** (`utils/navegacion.ts`): cada pantalla agrega una entrada al historial del
navegador, así el gesto o botón atrás vuelve a la pantalla anterior en vez de salir de la app.
- En la configuración del hogar y en el ciclo de inspección, "atrás" retrocede un paso.
- Si hay una ventana de confirmación o el menú de usuario abierto, "atrás" los cierra.
- Desde el Inicio, "atrás" sale de la app (es la pantalla principal).
- Sin sesión, "atrás" no deja volver a pantallas privadas.
- Al recargar la página se vuelve a la misma pantalla.
Para que otra pantalla atienda "atrás" por su cuenta: `useAtrasInterno(() => { ...; return true })`.

**Sesión** (`utils/sesion.ts`):
- Con "Recordarme": la sesión queda guardada aunque se cierre el navegador.
- Sin "Recordarme": sobrevive a recargar la página (por ejemplo, cuando Android recarga al volver de
  la cámara), pero se cierra al cerrar la pestaña.
- El login recuerda el último correo usado.
Con Firebase se reemplaza por `setPersistence(...)` y `onAuthStateChanged` (marcado en `App.tsx`).

**Recuperar contraseña** (`pages/ForgotPassword.tsx`): pide el correo (ya viene escrito si se puso en el
login), muestra "Te enviamos un enlace" y permite reenviar después de 30 segundos. Por seguridad, el
mensaje no confirma si el correo tiene cuenta. El envío real se conecta en `App.tsx` con
`sendPasswordResetEmail(auth, email)` de Firebase.

## Casa ilustrada (Inicio)

En "Mi casa" del Inicio, la lista de ambientes se reemplazó por una casa dibujada en corte
(`components/CasaIlustrada.tsx`, SVG propio): azotea con tanque, baño, depósito, cocina, lavandería,
cochera, patio y jardín.
- Gris = sin revisar · ámbar = con hallazgos (con el número y una insignia que late) · verde = limpio (✓).
- Tocar un ambiente abre su revisión. Los ambientes que la familia no tiene se ven apagados y no se pueden tocar.
- Cuando toda la casa está limpia, se marca el borde y aparecen destellos.
- Es accesible: cada ambiente es un botón con su nombre y estado para lectores de pantalla y teclado.

## Rikuy te guía: tu misión de hoy

La tarjeta principal del Inicio ya no es un panel: la mascota propone **una sola acción concreta**
según el hogar, el riesgo de la zona, la temporada y lo pendiente. Ejemplo:
"Hoy revisa la azotea. En temporada de lluvias, los tanques destapados y los fierros con agua son de los criaderos más comunes. Te toma 3 minutos."

- **Reglas** (`src/utils/mision.ts`), en este orden: corregir hallazgos → revisar el ambiente que falta con más riesgo
  (la temporada de lluvias, de diciembre a abril, sube lo que está al aire libre) → repaso si ya toca según el riesgo → hábito de 1 minuto.
- **¿Por qué esta misión?** muestra las razones de la decisión (temporada, riesgo, casos en aumento, niños o adultos mayores en casa).
- El ambiente de la misión se marca en la casa ilustrada con un borde animado y la etiqueta **HOY**.
- Los hábitos se marcan con "Ya lo hice" y la app lo recuerda durante ese día (`rikuy:mision`).
- **Gemma**: si se define `VITE_MISION_URL`, el backend redacta el mensaje (ver `docs/CONTRATO_MISION.md`).
  Las reglas siguen decidiendo la acción. El frontend descarta textos largos, con enlaces o que mencionen medicamentos.

## Tu impacto

Contadores reales que crecen con el uso y una galería antes/después:
- **Criaderos eliminados**: se suman solo cuando una corrección se **verifica** con la foto del después
  (no cuenta "Lo haré después"). También cuenta lo corregido en "Casa inundada".
- **Ambientes protegidos**: ambientes limpios ahora, de los que tiene la familia.
- **Semanas de racha**: la misma racha del progreso.
- En el Inicio, la tarjeta "Tu impacto" muestra los contadores (suben con una animación), un "+N hoy" y las últimas fotos.
  La pantalla "Tu impacto" tiene cada corrección con un **comparador deslizable** antes/después (dedo, mouse o flechas del teclado).
- Las fotos se guardan como miniaturas de 480 px en este navegador (`rikuy:impacto`), máximo 12 pares. Si se llena el
  almacenamiento, se quitan primero las fotos más antiguas y los contadores se conservan.
- "Borrar fotos de la galería" quita las fotos sin tocar los contadores. "Borrar mis datos" (perfil) borra todo.
- TODO backend: subir las fotos a Cloud Storage y los contadores a Firestore.

## Conexión con el backend (v0.3.0)

El frontend se conecta al backend FastAPI y a **Firebase Authentication**: cuentas reales, perfil, casa y
ambientes en el servidor, consentimiento para analizar fotos y registro de inspecciones.
Sin configuración de Firebase sigue en **modo demo**. Detalle completo: [docs/CONEXION_BACKEND.md](docs/CONEXION_BACKEND.md).

1. Copia `.env.example` como `.env` y completa la configuración de la app web de Firebase
   (el mismo proyecto que usa el backend).
2. Levanta el backend (`python -m app`, puerto 8000).
3. `npm install` y `npm run dev` → http://localhost:3000

En desarrollo, Vite reenvía `/api`, `/health` y `/ready` al backend, así que no hay problemas de CORS.

## Escaneo en vivo (Gemini Live)

Desde el Inicio (**Escaneo en vivo**) o desde la inspección guiada. La persona recorre un ambiente con la cámara;
se envía 1 imagen por segundo a Gemini Live y Rikuy avisa por voz y texto cada posible criadero.
Al terminar, un resumen con cada hallazgo y su acción, y el botón para corregir y verificar con foto.

- Credencial: token efímero del backend (`POST /api/live/session`, ver [docs/CONTRATO_LIVE.md](docs/CONTRATO_LIVE.md)).
- Solo para probar en local: `VITE_GEMINI_DEV_API_KEY` en `.env` (funciona con `npm run dev`; la compilación se niega).
- Sin ninguna de las dos: modo demo.
- La cámara necesita HTTPS o `localhost`.
