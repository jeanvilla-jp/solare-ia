# IA Board — localhost

Editor visual de arquitectura de información inspirado en el flujo de Diagram Mode, pero personalizado para el método:

**1 ventana → 1 módulo → varias secciones → ficha/modal por sección.**

## Ejecutar localmente

No requiere instalar paquetes.

### Windows
1. Abre PowerShell dentro de esta carpeta.
2. Ejecuta:

```powershell
py -m http.server 3000
```

3. Abre: `http://localhost:3000`

### macOS / Linux

```bash
python3 -m http.server 3000
```

Abre: `http://localhost:3000`

## Funciones incluidas

- Lienzo blanco con retícula de puntos.
- Zoom y pan.
- Ventanas/páginas arrastrables.
- Regla fija: una ventana tiene un solo módulo.
- Cada módulo puede tener varias secciones.
- Click en sección abre ficha/modal completa.
- Descripción con formato enriquecido básico.
- Responsable, etiquetas, color, enlace, actividad y discusión.
- Conectores entre secciones + backlinks automáticos.
- Notas adhesivas.
- Reordenamiento y movimiento de secciones entre ventanas.
- Personalización de colores globales y color por ventana/sección.
- Undo / redo.
- Guardado automático en `localStorage`.
- Exportar/importar tablero en JSON.
- Doble click en canvas para crear una ventana.

## Atajos

- `V`: seleccionar
- `H`: mano / mover canvas
- `P`: nueva ventana
- `C`: conectar secciones
- `N`: nota
- `Ctrl/Cmd + Z`: deshacer
- `Ctrl/Cmd + Shift + Z`: rehacer
- `Esc`: cerrar modal / volver a seleccionar
- `Ctrl/Cmd + rueda`: zoom

## Persistencia

Los cambios quedan guardados en el navegador del equipo donde se ejecuta. Para mover un tablero a otro equipo usa Exportar/Importar JSON.
