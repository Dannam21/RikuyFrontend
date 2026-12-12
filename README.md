# Rikuy · Pantalla de inicio de sesión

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
  App.tsx                      # Usa <Login /> y conecta las acciones
  pages/Login.tsx              # Pantalla (formulario, validación, estados)
  pages/Login.css              # Estilos mobile-first + versión laptop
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

Si `onLogin` lanza un error, la pantalla muestra el mensaje "No pudimos iniciar sesión…".
