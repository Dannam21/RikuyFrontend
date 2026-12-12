# Contrato: análisis de foto (frontend ↔ backend)

Este documento describe **qué envía el frontend y qué espera recibir**, para que el equipo
de backend arme el endpoint como prefiera. El frontend no llama al modelo directamente.

## Petición

`POST {VITE_ANALISIS_URL}` con `Content-Type: application/json`

```json
{
  "imagenBase64": "<JPEG en base64, sin el prefijo data:image/jpeg;base64,>",
  "ambiente": "Patio",
  "contexto": "inspeccion"
}
```

- La foto llega reducida a 1280 px en su lado mayor (normalmente 150–400 KB).
- `ambiente` es uno de: Patio, Azotea, Cocina, Baño, Lavandería, Jardín, Cochera, Depósito.
  En modo inundación: Patio y charcos, Techo y azotea, Desagües y canaletas, Pisos de la casa, Frente y alrededores.
- `contexto` es `inspeccion` (primera foto de un ambiente), `inundacion` (primera foto después de lluvias
  fuertes o una inundación: interesa sobre todo el agua estancada en pisos, techos, charcos y desagües)
  o `verificacion` (foto tomada después de corregir).
  El backend puede usar el mismo análisis para ambos; el frontend decide si quedó corregido
  (ver "Verificación" más abajo).

## Respuesta esperada (200 OK)

```json
{
  "hallazgos": [
    {
      "id": "h1",
      "objeto": "Balde azul",
      "estado": "con_agua",
      "explicacion": "Se ve agua dentro y no tiene tapa.",
      "caja": [330, 120, 980, 560]
    }
  ],
  "resumen": "En tu patio hay un recipiente con agua que puede ser criadero del zancudo.",
  "modelo": "gemma-3-27b-it"
}
```

| Campo | Tipo | Notas |
|---|---|---|
| `hallazgos` | lista | Máximo 6, del más riesgoso al menos riesgoso. Lista vacía si no hay nada. |
| `hallazgos[].id` | texto | Opcional. Si no viene, el frontend usa `h1`, `h2`… |
| `hallazgos[].objeto` | texto | En palabras simples. |
| `hallazgos[].estado` | texto | `con_agua`, `destapado` o `incierto`. Cualquier otro valor se toma como `incierto`. |
| `hallazgos[].explicacion` | texto | Una frase para la familia. |
| `hallazgos[].caja` | `[ymin, xmin, ymax, xmax]` | Opcional. Valores de 0 a 1000 relativos a la imagen. Sin caja, el hallazgo igual se muestra en la lista. |
| `resumen` | texto | Una frase con lo más importante. |
| `modelo` | texto | Se muestra como "Analizado con Gemma/Gemini". |

**Significado de los estados (lo que muestra la pantalla):**
- `con_agua` → rojo, "Con agua visible": se ve agua y está destapado.
- `destapado` → ámbar, "Destapado": abierto o boca arriba, sin agua visible.
- `incierto` → gris, "No se puede determinar": la familia debe revisarlo a mano.

## Errores

Cualquier respuesta que no sea 2xx hace que la pantalla muestre "No pudimos analizar la foto"
con los botones Reintentar y Tomar otra foto.

## Recomendaciones para el backend (sugerencias, no obligatorias)

- Pedirle al modelo que no invente objetos y que **nunca afirme ver larvas ni zancudos**.
- Usar `incierto` cuando la foto esté oscura o lejos, en vez de adivinar.
- No marcar recipientes bien tapados o volteados boca abajo.
- Habilitar CORS para el dominio del frontend.

## Verificación (paso 4)

El frontend envía la foto "después" al mismo endpoint con `"contexto": "verificacion"` y decide así:
- **Corregido:** la respuesta no trae hallazgos `con_agua` ni `destapado`.
- **Revisa a mano:** solo trae hallazgos `incierto`. La persona confirma si quedó bien.
- **No corregido:** trae al menos un hallazgo `con_agua` o `destapado`.

## Modo casa inundada

Mismo endpoint y mismo formato de respuesta. En `objeto` conviene usar palabras como
"charco", "agua estancada", "canaleta" o "desagüe": el frontend las usa para elegir la recomendación
(sacar el agua, destapar el desagüe, etc.). `con_agua` significa que se ve agua estancada.
