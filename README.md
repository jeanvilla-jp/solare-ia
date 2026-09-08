# SOLARE IA

SOLARE IA es una plataforma colaborativa para estructurar sitemaps, módulos y secciones sobre un canvas visual.

## Estado del MVP

- Autenticación con Supabase y sesión persistente.
- Registro interno restringido a cuentas `@webtilia.com` (las cuentas de testing existentes se conservan).
- Dashboard de proyectos y creación de boards.
- Canvas con ventanas, secciones, conectores, notas y personalización visual.
- Aislamiento de proyectos privados y arquitectura de equipos mediante RLS.
- Fase 3: enlaces públicos revocables de solo lectura sin necesidad de cuenta.
- Producción conectada a GitHub `main` mediante Vercel Git Integration.

## Producción

https://solare-ia.vercel.app

## Base de datos

Las migraciones de Supabase se versionan en `supabase/migrations/`.

> `ia-board-local` es únicamente una referencia visual histórica y no debe mezclarse con este proyecto.
