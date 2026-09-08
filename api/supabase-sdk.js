module.exports = async function handler(req, res) {
  const sources = [
    'https://unpkg.com/@supabase/supabase-js@2.44.4/dist/umd/supabase.js',
    'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.44.4/dist/umd/supabase.js'
  ];

  for (const source of sources) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const response = await fetch(source, { signal: controller.signal });
      if (!response.ok) continue;
      const body = await response.text();
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.status(200).send(body);
    } catch (_) {
      // Try the next pinned source.
    } finally {
      clearTimeout(timer);
    }
  }

  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.status(503).send("console.error('SOLARE: no se pudo cargar el SDK local de Supabase');");
};
