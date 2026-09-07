# SOLARE IA

Fuente oficial de SOLARE IA.

## Producción

- Rama oficial: `main`
- Producción: `https://solare-ia.vercel.app`
- Supabase: proyecto `SOLARE IA`

## Funcionalidades actuales

- Autenticación y sesión persistente con Supabase
- Dashboard de proyectos
- Canvas con ventanas, módulos y secciones
- Comentarios, etiquetas y actividad
- Conectores entre secciones y backlinks funcionales
- Notas adhesivas
- Tema por proyecto con presets
- Zoom, pan, ajustar todo, duplicar ventana y atajos

## Base de datos

La migración `supabase/migrations/20260907_connections_notes_theme.sql` crea las tablas `connections` y `notes`, añade las columnas `theme_*` a `boards` y aplica RLS usando el modelo existente `private.can_view_board()` / `private.can_edit_board()`.

La migración fue aplicada a producción el 2026-09-07.
