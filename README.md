# Rikuy · Inicio de sesión y registro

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
  App.tsx                      # Cambia entre Login y Registro, y conecta las acciones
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
