# SOLARE IA

SOLARE IA es una herramienta visual para organizar arquitectura de sitios y productos mediante proyectos, ventanas, módulos y secciones sobre un canvas interactivo.

## Estado actual

Base recuperada del prototipo funcional de SOLARE IA:

- Autenticación con Supabase (correo y Google)
- Sesión persistente
- Dashboard de proyectos
- Creación y edición de proyectos
- Canvas interactivo con pan y zoom
- Ventanas, módulos y secciones
- Modal de edición
- Undo / redo
- Persistencia del contenido
- Conectores entre secciones con curvas Bézier, backlinks funcionales, notas adhesivas y tema de color por proyecto (rama `claude-local-design`, pendiente de mergear a `main`)

## Stack actual

La versión recuperada es un prototipo web estático en HTML, CSS y JavaScript, conectado a Supabase desde el cliente.

## Migración de base de datos pendiente

Las tablas `connections` y `notes`, y las columnas `theme_*` de `boards`, están
definidas en `supabase/migrations/20260907_connections_notes_theme.sql` pero
**no han sido aplicadas** al proyecto de Supabase — quien tenga acceso al SQL
editor (o `supabase db push`) debe ejecutar ese script antes de que conectores,
backlinks, notas y tema persistan en la nube. Es aditivo e idempotente: no
toca datos ni columnas existentes. Hasta entonces, la app sigue funcionando
con normalidad (auth, dashboard, proyectos, tags, comentarios); las funciones
nuevas fallan de forma controlada con un aviso en pantalla.

## Próximos pasos

Esta base se mantendrá como punto de partida para evolucionar SOLARE IA hacia una aplicación modular y colaborativa inspirada funcionalmente en herramientas de diagramación como Whimsical, sin copiar su interfaz.
