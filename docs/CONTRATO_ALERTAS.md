# Contrato: alertas por distrito (frontend ↔ backend)

Qué pide el frontend y qué espera recibir para la pantalla **Alertas de tu zona**
y la campanita del Inicio. El backend decide de dónde saca los datos
(por ejemplo, datos abiertos o salas situacionales del CDC-Minsa).

## Petición

`GET {VITE_ALERTAS_URL}?distrito=Piura&provincia=Piura&departamento=Piura`

## Respuesta esperada (200 OK)

```json
{
  "distrito": "Piura",
  "riesgo": "alto",
  "cambioPorcentaje": 32,
  "periodoDias": 7,
  "casosPeriodo": 145,
  "actualizado": "2026-12-11T10:00:00-05:00",
  "fuente": "CDC-Minsa, SE 49"
}
```

| Campo | Tipo | Notas |
|---|---|---|
| `distrito` | texto | Nombre a mostrar. |
| `riesgo` | texto | `bajo`, `medio` o `alto`. Si viene otro valor, el frontend usa el riesgo guardado del distrito. |
| `cambioPorcentaje` | número o `null` | Cambio de casos frente al periodo anterior, en %. `32` = subió 32 %. `-5` = bajó 5 %. `null` si no hay dato (la tarjeta de tendencia no se muestra). |
| `periodoDias` | número | Días del periodo comparado. Por defecto 7. |
| `casosPeriodo` | número o `null` | Opcional. Casos en el periodo. |
| `actualizado` | fecha ISO | Fecha de los datos. Se muestra "Actualizado el…". |
| `fuente` | texto | Se muestra "Fuente: …". Debe ser la fuente real. |

## Cómo lo usa el frontend

- **Campanita con punto rojo** en el Inicio cuando hay alerta activa:
  riesgo `alto`, o riesgo `medio` con `cambioPorcentaje` mayor que 0.
- **Frecuencia de recordatorios** según el riesgo: alto → cada 3 días; medio y bajo → una vez por semana.
  (Está en `src/utils/recordatorios.ts`. Si el backend envía las notificaciones push,
  conviene que use la misma regla.)
- Cualquier respuesta que no sea 2xx muestra "No pude revisar las alertas de tu zona" con un botón Reintentar.

## Fuera del frontend

Las **notificaciones push** (que lleguen al celular con la app cerrada) las tiene que enviar el backend,
por ejemplo con Firebase Cloud Messaging. El frontend solo muestra las alertas cuando la app está abierta.
