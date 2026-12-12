# Contrato: Panel para la comunidad (frontend ↔ backend)

Qué pide el panel para promotores de salud y qué espera recibir. Los datos salen de los
reportes que hacen las familias en la app (análisis de fotos), agregados por zona.

## Petición

`GET {VITE_PANEL_URL}?distrito=Piura&semanas=4`

- `semanas`: 4 u 8 (filtro "Últimas 4 / 8 semanas").

## Respuesta esperada (200 OK)

```json
{
  "distrito": "Piura",
  "periodoSemanas": 4,
  "zonas": [
    {
      "id": "z1",
      "nombre": "AAHH Los Jardines",
      "criaderos": 28,
      "conAgua": 8,
      "viviendasRevisadas": 16,
      "ultimaVisita": "2026-12-02T10:00:00-05:00",
      "x": 55,
      "y": 35
    }
  ],
  "semanas": [
    { "etiqueta": "Sem 1", "reportes": 18 },
    { "etiqueta": "Sem 2", "reportes": 21 }
  ],
  "actualizado": "2026-12-11T10:00:00-05:00",
  "fuente": "Reportes de familias en Rikuy"
}
```

| Campo | Tipo | Notas |
|---|---|---|
| `zonas[].criaderos` | número | Recipientes `con_agua` o `destapado` reportados en el periodo. |
| `zonas[].conAgua` | número | De esos, los que tenían agua visible. |
| `zonas[].viviendasRevisadas` | número | Viviendas que hicieron al menos una revisión en el periodo. |
| `zonas[].ultimaVisita` | fecha ISO o `null` | Última visita del promotor a la zona. |
| `zonas[].x`, `zonas[].y` | número 0–100 | Opcional. Posición en el mapa esquemático. Sin posición, la zona aparece en la lista pero no en el mapa. |
| `zonas[].nivel` | `alta` / `media` / `baja` | Opcional. Si no viene, el frontend lo calcula. |
| `semanas[]` | lista | Criaderos reportados por semana, de la más antigua a la más reciente. |

## Cómo prioriza el frontend

- Puntaje = `conAgua × 2 + (criaderos − conAgua)`: lo que tiene agua visible pesa el doble.
- Nivel según el puntaje respecto a la zona con más puntaje del periodo: ≥ 66 % alta, ≥ 33 % media, resto baja.
- "Zonas prioritarias" = zonas de nivel alta.

## Lo que todavía es solo del navegador

- **Visitas programadas:** se guardan en este navegador (`localStorage`). Para compartirlas con el equipo
  hace falta un endpoint del backend (por ejemplo `POST /visitas`).
- **Descargar reporte:** el CSV se arma en el navegador con los datos que ya llegaron.
- **Acceso:** el panel no tiene inicio de sesión propio. Antes de usarlo con datos reales, el backend debe
  restringirlo a promotores autorizados.
