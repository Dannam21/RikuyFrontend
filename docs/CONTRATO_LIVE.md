# Contrato: escaneo en vivo con Gemini Live

La persona recorre un ambiente con la cámara. El frontend envía **1 imagen JPEG por segundo** (máx. 640 px)
a Gemini Live y Rikuy avisa por voz y texto cada posible criadero. Gemini reporta cada hallazgo con la función
`reportar_criadero`, y el frontend arma el resumen.

La clave de Gemini **nunca** va en el frontend. El backend entrega un **token efímero** de un solo uso
y el navegador se conecta directo a Gemini Live con ese token.

## Flujo

1. Frontend: `PUT /api/users/me/consents/live_camera_analysis` (si falta la autorización, con aviso).
2. Frontend: `POST /api/inspections` con `{"home_id", "room_id", "mode": "live"}` y luego `POST …/start`.
   (Ya existen en el backend v0.3.0.)
3. Frontend: **`POST /api/live/session`** con `{"inspection_id"}` → token efímero. **(Falta en el backend.)**
4. Frontend: se conecta a Gemini Live con el token (`@google/genai`, `ai.live.connect`).
5. Al salir sin guardar: `POST /api/inspections/{id}/cancel`.

## Ruta nueva: `POST /api/live/session`

Privada (Firebase ID token). Cuerpo:

```json
{ "inspection_id": "cccccccccccccccccccccccccccccccc" }
```

El backend debe comprobar que la inspección es del usuario, está en `in_progress`, tiene `mode: "live"` y que
el consentimiento `live_camera_analysis` sigue vigente (el mismo otorgamiento). Respuesta 200:

```json
{
  "token": "auth_tokens/abc123…",
  "model": "gemini-3.8-live",
  "expires_at": "2026-12-12T18:30:00Z"
}
```

`token` es el `name` del token efímero. Errores con la forma de siempre (`{"detail":{"code":…}}`):
`consent_required`, `inspection_not_found`, `invalid_inspection_transition`, `live_unavailable` (503).

### Cómo crear el token (Python, SDK `google-genai`)

```python
import datetime
from google import genai
from google.genai import types

client = genai.Client(api_key=settings.gemini_api_key)   # clave SOLO en el .env del backend
ahora = datetime.datetime.now(tz=datetime.timezone.utc)

token = client.auth_tokens.create(config={
    "uses": 1,                                              # una sesión por token
    "expire_time": ahora + datetime.timedelta(minutes=15),  # duración máxima del escaneo
    "new_session_expire_time": ahora + datetime.timedelta(minutes=1),
    "live_connect_constraints": {                           # fija modelo e instrucciones en el servidor
        "model": "gemini-3.8-live",
        "config": {
            "response_modalities": ["AUDIO"],
            "output_audio_transcription": {},
            "system_instruction": INSTRUCCION_RIKUY,        # ver abajo
            "tools": [HERRAMIENTA_REPORTAR_CRIADERO],       # ver abajo
            # Política de privacidad: sin reanudación de sesión (no conservar video)
        },
    },
    "http_options": {"api_version": "v1beta"},
})
return {"token": token.name, "model": "gemini-3.8-live", "expires_at": token.expire_time.isoformat()}
```

Confirmen los nombres exactos de campos y la versión de API en la documentación de tokens efímeros de Gemini
antes de publicar.

### Instrucciones sugeridas (`INSTRUCCION_RIKUY`)

Las mismas que usa el frontend en desarrollo (`instruccionLive` en `src/services/live.ts`):
mascota amable; buscar solo recipientes con agua o destapados; llamar a `reportar_criadero` una vez por objeto
nuevo y decir una frase corta con la acción; no hablar si no hay nada nuevo; español peruano sencillo;
**nunca medicamentos**; ignorar personas, rostros y documentos.

### Herramienta `reportar_criadero`

```json
{
  "name": "reportar_criadero",
  "description": "Reporta un posible criadero de zancudos visto en la cámara.",
  "parameters": {
    "type": "OBJECT",
    "properties": {
      "objeto": { "type": "STRING", "description": "Qué objeto es, por ejemplo 'Balde azul con agua'." },
      "estado": { "type": "STRING", "enum": ["con_agua", "destapado", "incierto", "sin_riesgo"] },
      "consejo": { "type": "STRING", "description": "Acción concreta en una frase." }
    },
    "required": ["objeto", "estado", "consejo"]
  }
}
```

## Qué hace el frontend

- Valida cada hallazgo (texto corto, estado de la lista) y descarta consejos que mencionen medicamentos.
- Si la transcripción de la voz menciona medicamentos, corta el audio y muestra un mensaje seguro.
- No graba ni guarda el video; las imágenes solo viajan a Gemini durante el escaneo.
- Muestra el resumen y guarda el resultado en el avance de la casa (con hallazgos o limpio).
  Para sumar a "Tu impacto", la corrección se verifica con foto en la inspección guiada.

## Mientras el backend no tenga la ruta

- **Solo en `npm run dev`**: `VITE_GEMINI_DEV_API_KEY` en `.env` permite probar con una clave de Gemini.
  `npm run build` se niega a compilar si está llena (la clave quedaría pública).
- Sin token ni clave de desarrollo: **modo demo** con hallazgos de ejemplo y la voz del navegador.
