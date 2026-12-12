# Conexión con el backend de Rikuy (v0.3.0)

El frontend se conecta al backend FastAPI y a Firebase Authentication. Si no hay configuración de Firebase,
la app sigue en **modo demo** (cuentas y casa guardadas solo en el navegador), como antes.

## Qué usa del backend

| Pantalla | Qué hace | Rutas |
| --- | --- | --- |
| Login | Indicador "Servidor conectado · v0.3.0" | `GET /health` |
| Registro | Cuenta en Firebase y perfil en el backend | Firebase `createUserWithEmailAndPassword` · `POST /api/users/me/profile` |
| Login | Sesión con Firebase ("Recordarme" = sesión local o de pestaña) y casa guardada | Firebase `signInWithEmailAndPassword` · `POST /api/users/me/profile` (idempotente) · `GET /api/homes` · `GET /api/homes/{id}/rooms` |
| Olvidé mi contraseña | Correo de recuperación de Firebase | Firebase `sendPasswordResetEmail` |
| Configurar / editar hogar | Crea la vivienda, actualiza el tamaño del hogar, agrega o archiva ambientes | `POST/PATCH /api/homes` · `POST/DELETE /api/homes/{id}/rooms` |
| Inspección → "Analizar con IA" | Pide autorización (aviso de privacidad), registra la inspección y la inicia | `GET /api/users/me/consents` · `PUT /api/users/me/consents/image_analysis` · `POST /api/inspections` · `POST …/start` |
| Inspección (salir sin terminar) | Cancela la inspección | `POST /api/inspections/{id}/cancel` |
| Escaneo en vivo | Autorización `live_camera_analysis`, inspección `mode: live` y token efímero para Gemini Live | `PUT …/consents/live_camera_analysis` · `POST /api/inspections` · **`POST /api/live/session` (falta)** |
| Mi perfil → Privacidad | Autorizar o retirar el análisis de fotos | `GET/PUT /api/users/me/consents` |
| Mi perfil → Borrar mi casa y mis datos | Archiva la vivienda | `DELETE /api/homes/{id}` |
| Cerrar sesión | Cierra la sesión de Firebase | Firebase `signOut` |

Todas las rutas privadas envían `Authorization: Bearer <ID token>`. Si el backend responde `token_expired`,
se renueva el token una vez; ante `token_revoked`, `invalid_token` o `user_disabled` se cierra la sesión.

### Cómo se guardan los ambientes

| App | `room_type` | Nombre |
| --- | --- | --- |
| patio | `patio` | Patio |
| azotea | `rooftop` | Azotea |
| cocina | `kitchen` | Cocina |
| bano | `bathroom` | Baño |
| lavanderia | `laundry` | Lavandería |
| jardin | `garden` | Jardín |
| cochera | `other` | Cochera |
| deposito | `other` | Depósito |

La vivienda se crea con `name: "Mi casa"` (sin direcciones) y `housing_type: "house"`.
Los ids del servidor se recuerdan en `localStorage` (`rikuy:remoto`) para no crear duplicados.

### Qué sigue en el dispositivo (el backend v0.3.0 todavía no lo guarda)

- Distrito y nivel de riesgo, niños y adultos mayores en casa.
- Estado de cada ambiente, racha, misión de hoy y "Tu impacto" (las fotos nunca salen del navegador).
- El análisis con IA, el plan y la verificación siguen en **modo demo**.

Si el servidor no responde, la app sigue funcionando con los datos del dispositivo y vuelve a subir la casa
cuando hay conexión. Si entra **otra cuenta** en el mismo navegador, se borran los datos de la casa anterior.

## Configuración

Copia `.env.example` como `.env`:

```env
VITE_BACKEND_URL=http://127.0.0.1:8000   # backend local (proxy de Vite)
VITE_API_URL=                            # vacío en desarrollo

# Firebase Console > Configuración del proyecto > Tus apps > App web
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_APP_ID=...
```

Debe ser **el mismo proyecto de Firebase** que usa el backend (`FIREBASE_PROJECT_ID`), con el proveedor
"Correo electrónico/contraseña" activado.

En desarrollo, Vite reenvía `/api`, `/health` y `/ready` al backend (sin CORS). El frontend corre en el
puerto **3000**, que es el origen que el backend permite por defecto.

**Nunca** pongas en el frontend claves de servidor, de cuentas de servicio ni de Gemini: todo lo que empieza
con `VITE_` queda visible para cualquiera en el navegador.

## Pendientes para el equipo del backend

1. **Emulador de Authentication:** el backend rechaza los tokens del emulador (`invalid_token`), porque
   `TOKEN_PATTERN` exige firma y los tokens del emulador vienen sin firma (`xxx.yyy.`). Para probar en local
   hace falta un proyecto real de Firebase, o aceptar ese formato solo cuando `FIREBASE_AUTH_EMULATOR_HOST` esté activo.
2. **Completar inspecciones:** no hay ruta para pasar a `completed`; las inspecciones terminadas quedan en `in_progress`.
3. **Guardar distrito y datos del hogar** (niños, adultos mayores) y el estado de los ambientes.
4. **Escaneo en vivo:** crear `POST /api/live/session` (token efímero de Gemini Live). Ver `docs/CONTRATO_LIVE.md`.
5. **Análisis con Gemini/Gemma** (fotos, verificación y voz): el frontend ya tiene contratos en `docs/CONTRATO_*.md`.
6. Para la app publicada: agregar el dominio del frontend a `CORS_ORIGINS`.
