# HERCULES

Tu entrenador personal de CrossFit para el iPhone: rutina personalizada de 2-3 sesiones por semana (máx. 60 min, para hacer en el box), registro de series y WODs, feedback por ejercicio y marcas personales. Claude lee el progreso y ajusta la rutina.

## Cómo funciona

- **App**: `app/index.html` es una página única que vive como artefacto de Claude (se abre desde la app de Claude en el iPhone o en Safari y se puede añadir a la pantalla de inicio).
- **Datos**: se guardan en la base de datos del artefacto (privada, solo la ve el propietario). Colecciones:
  - `meta/plan` — bloque actual, objetivo, nota del entrenador e historial de ajustes.
  - `meta/profile` — peso, altura, edad, experiencia, objetivos, lesiones.
  - `sessions/<id>` — una sesión de la rutina (bloques → ejercicios; `ref` + `pct` calculan la carga sobre el 1RM estimado).
  - `logs/<sessionId>` — registro de cada sesión: series (kg × reps), resultados de WOD, feedback (`facil`, `duro`, `molestia`, `tecnica`), RPE y notas. Sin feedback = fue bien.
  - `prs/<movimiento>` — mejor marca e historial (1RM estimado con Epley, tiempos, rondas).
  - `classes/<id>` — clases del box (no cambian la rutina, solo dan contexto).
- **Ajustes**: desde la app («Ajustar la rutina con Claude») o pidiéndolo en el proyecto de Claude, que edita `sessions/*` directamente.
- **Rutina inicial**: `plan/bloque-1.json` (Bloque 1 · Base y calibración, desde el 4 de enero de 2027).
