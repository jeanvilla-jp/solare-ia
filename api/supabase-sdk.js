const fs = require('fs');
const path = require('path');

let cachedBody = null;

function resolveSdkPath() {
  const entry = require.resolve('@supabase/supabase-js');
  const candidates = [
    path.resolve(path.dirname(entry), '../umd/supabase.js'),
    path.resolve(path.dirname(entry), '../../dist/umd/supabase.js'),
    path.resolve(process.cwd(), 'node_modules/@supabase/supabase-js/dist/umd/supabase.js')
  ];
  return candidates.find((p) => fs.existsSync(p));
}

module.exports = function handler(req, res) {
  try {
    if (!cachedBody) {
      const sdkPath = resolveSdkPath();
      if (!sdkPath) throw new Error('Supabase UMD bundle not found');
      cachedBody = fs.readFileSync(sdkPath, 'utf8');
    }

    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(cachedBody);
  } catch (error) {
    console.error('SOLARE Supabase SDK local bundle error:', error);
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).send("console.error('SOLARE: no se pudo cargar el SDK local de Supabase');");
  }
};
