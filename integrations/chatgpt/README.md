# Solare IA — integración ChatGPT (preview)
 
## Estado
Implementación inicial del endpoint MCP stateless en `api/solare-mcp.js`.
No activar en producción hasta validar seguridad, despliegue y autorización.
No modifica el editor, ni aplica migraciones, ni utiliza service_role.

### Herramientas
- read_sitemap: lee el snapshot público existente, incluyendo ventanas, secciones, HTML, referencias, etiquetas, notas y ambos tipos de conectores.
- update_sitemap_title: cambia un título existente de página o sección con comprobación del valor anterior.
- update_section_text: añade texto escapado a una sección; conserva el HTML, referencias e imágenes existentes. No reemplaza ni elimina contenido.
 
Las dos herramientas de edición se anuncian solamente si se configuró OAuth. Comprueban autorización, rol owner/editor, pertenencia al tablero, valor previo, versión de seguridad y resultado de la escritura. No se implementan aún creación, borrado, cambios de conexiones o edición masiva. El historial existente se conserva; no se promete restauración completa de conectores. No enviar tokens al chat.

## Configuración (entorno de prueba)
1. Crear un preview de Vercel con raíz del repositorio que incluya api/solare-mcp.js. No cambiar los ajustes de producción para probar.
2. Configurar SOLARE_SUPABASE_PUBLISHABLE_KEY (clave publicable del proyecto existente). No usar service_role. El endpoint sólo anuncia lectura sin otras variables.
3. Para escritura: configurar SOLARE_MCP_RESOURCE con la URL HTTPS exacta del endpoint y SOLARE_MCP_OAUTH_CLIENT_ID con el identificador del cliente OAuth autorizado.
4. Antes de configurar el paso 3, implementar y probar el consentimiento OAuth 2.1/PKCE en Solare y el emisor Supabase: token firmado con issuer del proyecto, audience del endpoint, client_id aprobado y scope solare:write. El emisor debe aceptar resource y emitir claims adecuados. Esto todavía no está configurado ni verificado; no habilitar escritura hasta entonces. El token debe funcionar con Auth y las políticas RLS. Verificar que OAuth no amplíe el acceso de los clientes a otros datos de Supabase.
5. Revisar metadata del recurso en GET /api/solare-mcp?metadata=1 y el flujo OAuth. Para el servidor remoto se requiere un plan/workspace compatible. En cuentas personales, evaluar un MCP alojado por ChatGPT Sites; requiere crear/publicar el Site e instalar el plugin por el propietario. No se asume que Sites pueda conectar automáticamente este endpoint o su OAuth.
6. Ejecutar node --test integrations/chatgpt/solare-mcp.test.cjs, y usar MCP Inspector contra el preview. Probar un tablero desechable: enlace activo, enlace revocado, dos usuarios (editor y viewer), edición concurrente, versión previa, persistencia y lectura posterior. Validar que no se registren tokens ni contenido de tableros.
7. Sólo tras pasar las pruebas, considerar el despliegue y conectar/instalar el plugin.

## Comportamiento esperado
"Analiza este sitemap": sólo read_sitemap; devolver resumen por ventana, secciones, hallazgos y mejoras.
"Analiza y aplica mejoras": leer, proponer y aplicar únicamente las modificaciones solicitadas y compatibles con las herramientas. Si la herramienta no puede hacer un cambio, reportarlo; no afirmar que se guardó.
 
## Referencias
https://developers.openai.com/plugins/build/auth
https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
https://help.openai.com/en/articles/20001547-hosting-a-plugin-with-chatgpt-sites
https://supabase.com/docs/guides/auth/oauth-server/mcp-authentication
