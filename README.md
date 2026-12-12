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
  pages/Dashboard.tsx          # Inicio: riesgo, revisar mi casa, ambientes, racha, accesos
  pages/Dashboard.css
  data/ambientes.ts            # Catálogo de ambientes (nombre, pista, ícono)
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
