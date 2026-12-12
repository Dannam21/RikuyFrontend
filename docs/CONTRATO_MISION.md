# Contrato: misión de hoy ("Rikuy te guía")

La app elige **una sola acción** para hoy con reglas en el frontend (`src/utils/mision.ts`).
El backend con **Gemma** solo **redacta** el mensaje para que suene más cercano.
Gemma **no decide** qué hacer: el ambiente, el tipo de misión y el botón vienen de las reglas.

## Cómo deciden las reglas

1. **Corregir**: si hay hallazgos pendientes, el ambiente con más criaderos por eliminar.
2. **Revisar**: si faltan ambientes, el de más riesgo hoy. El puntaje usa el riesgo base del ambiente,
   la temporada (de diciembre a abril, lo que está al aire libre suma más) y, fuera de temporada, el agua guardada en casa.
3. **Repaso**: si todo está limpio pero ya pasaron los días que tocan según el riesgo de la zona (3 en riesgo alto, 7 en medio o bajo).
4. **Hábito**: si todo está al día, una acción de 1 minuto (tapar el tanque, cambiar el agua de floreros…).

La app muestra las razones ("¿Por qué esta misión?") para que la familia entienda la decisión.

## Petición

`POST {VITE_MISION_URL}`

```json
{
  "idioma": "es-PE",
  "mision": {
    "tipo": "revisar",
    "ambiente": "azotea",
    "titulo": "Hoy revisa la azotea",
    "textoBase": "En temporada de lluvias, los tanques destapados y los fierros con agua son de los criaderos más comunes. Te toma 3 minutos.",
    "minutos": 3,
    "razones": [
      "Te faltan 4 ambientes y la azotea es el de más riesgo.",
      "Es temporada de lluvias (dic–abr): lo que está al aire libre se llena de agua."
    ]
  },
  "hogar": {
    "distrito": "Piura",
    "riesgo": "alto",
    "personas": 4,
    "hayNinos": true,
    "hayAdultosMayores": false
  }
}
```

`tipo`: `corregir` | `revisar` | `repaso` | `habito`. `ambiente` puede ser `null` en los hábitos.

## Respuesta

```json
{ "texto": "Con estas lluvias, el tanque de la azotea es el primer lugar donde el zancudo busca agua. Dale una mirada a la tapa y a los fierros: son 3 minutos." }
```

## Reglas para el backend (prompt sugerido a Gemma)

- Reescribe `textoBase` en **1 o 2 frases**, en español peruano sencillo, tuteando y con tono amable.
- **No cambies la acción, el ambiente ni los minutos.** No agregues pasos nuevos.
- **Nunca menciones medicamentos ni dosis.** Si se habla de síntomas, solo sugerir ir al establecimiento de salud.
- No inventes cifras de casos que no estén en `razones`.
- Texto plano, sin enlaces ni emojis, de 20 a 260 caracteres.

## Qué valida el frontend

El frontend descarta la respuesta y usa el texto de las reglas si:
- el backend falla o tarda,
- `texto` no es un texto de 20 a 260 caracteres,
- menciona medicamentos, dosis o jarabes,
- trae enlaces o etiquetas.

Así la misión siempre se muestra, aunque el backend no esté disponible.
