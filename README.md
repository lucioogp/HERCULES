# HERCULES

Tu entrenador personal de CrossFit para el iPhone: rutina personalizada de 2-3 sesiones por semana (máx. 60 min, para hacer en el box), registro de series y WODs, feedback por ejercicio, marcas personales y temporizador de WODs. Un algoritmo propio lee tu progreso y calcula cada bloque del año.

## Cómo funciona

- **Web app** (`app/`): una página que se publica en GitHub Pages, se instala en el iPhone desde Safari (Compartir → Añadir a pantalla de inicio) y se abre a pantalla completa con su icono. Funciona sin conexión.
- **Datos**: en Supabase, tabla `public.docs` (una fila por documento, protegida por usuario con RLS; ver `supabase/schema.sql`). La app guarda también una copia en el dispositivo y sube los cambios cuando hay conexión.
  - `meta/plan` — bloque actual, objetivo, nota del entrenador e historial de cambios.
  - `meta/profile` — peso, altura, edad, experiencia, objetivos, lesiones.
  - `meta/roadmap` — plan del año: 12 bloques de 4 semanas en 3 fases.
  - `sessions/<id>` — una sesión (bloques → ejercicios; `ref` + `pct` calculan la carga sobre el 1RM estimado).
  - `logs/<sessionId>` — registro de cada sesión: series, resultados de WOD, feedback (`facil`, `duro`, `molestia`, `tecnica`), RPE; por ejercicio, `rpe` opcional y `pain` (`leve` o `limitante`). Una sesión sin RPE ni feedback es «sin dato»: no sube ni baja nada.
  - `prs/<movimiento>` — mejor marca (récord histórico) e historial. El 1RM de referencia que usan las cargas se calcula al vuelo con los 2 últimos bloques; no se guarda.
  - `classes/<id>` — clases del box (no cambian la rutina, solo dan contexto).
- **Algoritmo** (`app/rules.js` constantes y reglas de seguridad, `app/gen.js` bloques 2–3, `app/gen-year.js` bloques 4–12, `app/coach.js` autorregulación): determinista; lee series, marcas, tests, RPE, feedback y clases del box del bloque anterior y explica cada decisión en la app.
- **Orden de los bloques 9 a 11**: METCONs, fuerza máxima y potencia (`FINAL_ORDER` en `app/rules.js`); el 12 empieza con una semana de taper.
- **Autorregulación** (`app/coach.js`): ajuste del día (cansado, poco tiempo, molestia, sin box), vuelta tras 10 días o más sin registros, recálculo de las sesiones pendientes de un bloque empezado, bloque 1 según experiencia y aviso de solape con las clases del box. Una sesión ajustada guarda la original en `orig` y se puede deshacer.
- **Calendario**: las semanas de entrenamiento van de la 1 a la 48. Las 4 que sobran son semanas puente (`breaks` en `meta/plan`) y solo mueven fechas.
- **Campos opcionales nuevos**: perfil `unit` (`kg` o `lb`; todo se guarda en kg), `bar`, `lightStep`; clases `pat`; sesiones `day`, `orig`, `budget`; escaleras `lv: 2` (las antiguas se traducen al leerlas). Nada necesita migración.
- **Rutina inicial**: `plan/bloque-1.json` (Bloque 1 · Base y calibración, desde el 4 de enero de 2027), incluida en `app/seed.js`.
- **Versión de Claude**: el mismo `index.html` sigue funcionando como artefacto de Claude (usa la base de datos del artefacto). Desde Perfil → Tus datos se descarga una copia que la web app importa.

## Puesta en marcha

1. Supabase → SQL Editor: ejecutar `supabase/schema.sql`.
2. Supabase → Authentication → Sign In / Providers → Email: desactivar «Confirm email» (opcional) y, después de crear tu cuenta, desactivar «Allow new users to sign up».
3. `app/config.js`: URL del proyecto y clave publicable (pública por diseño).
4. GitHub → Settings → Pages → Source: **GitHub Actions**. Cada push a `main` publica `app/` (`.github/workflows/pages.yml`).

## Pruebas

`plan/gen-test.js`, `plan/gen3-test.js` y `plan/year-test.js` simulan los bloques con Node. `plan/feedback-test.js` comprueba cómo reaccionan a las molestias, el feedback y las series completadas. `plan/p0-test.js` cubre los límites de carga, los benchmarks fijos, la sesión C, el kipping y los WODs con molestias. `plan/p1-test.js` cubre la fase P1 y `plan/p2-test.js` la P2. `plan/sim-year.js [carpeta app anterior]` simula un año para 3 perfiles y compara dos versiones.
