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

exports.handler = async function handler() {
  try {
    if (!cachedBody) {
      const sdkPath = resolveSdkPath();
      if (!sdkPath) throw new Error('Supabase UMD bundle not found');
      cachedBody = fs.readFileSync(sdkPath, 'utf8');
    }

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
        'X-Content-Type-Options': 'nosniff'
      },
      body: cachedBody
    };
  } catch (error) {
    console.error('SOLARE Netlify Supabase SDK error:', error);
    return {
      statusCode: 503,
      headers: {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'no-store'
      },
      body: "console.error('SOLARE: no se pudo cargar el SDK local de Supabase');"
    };
  }
};
