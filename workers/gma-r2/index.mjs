const encoder = new TextEncoder();
// La web vive en manzoo.vercel.app; gma-filmo.vercel.app (nombre anterior) redirige allí, pero se sigue aceptando.
const sites = ['https://manzoo.vercel.app', 'https://gma-filmo.vercel.app'];

async function authorized(env, path, expires, signature) {
  const remaining = Number(expires) - Date.now();
  if (!env.SIGNING_KEY || !(remaining > 0 && remaining <= 14500000) ||
      !/^[0-9a-f]{64}$/.test(signature)) return false;
  const key = await crypto.subtle.importKey('raw', encoder.encode(env.SIGNING_KEY),
    {name:'HMAC', hash:'SHA-256'}, false, ['verify']);
  const bytes = Uint8Array.from(signature.match(/../g), hex => parseInt(hex,16));
  return crypto.subtle.verify('HMAC', key, bytes, encoder.encode(path+'|'+expires));
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get('Origin');
    const site = sites.includes(origin) ? origin : sites[0];
    const headers = new Headers({
      'Access-Control-Allow-Origin':site,
      'Vary':'Origin',
      'Access-Control-Allow-Methods':'GET, HEAD, OPTIONS',
      'Access-Control-Allow-Headers':'Range',
      'Access-Control-Expose-Headers':'Content-Length, Content-Range, Accept-Ranges',
      'Cache-Control':'private, no-store',
      'X-Content-Type-Options':'nosniff'
    });
    if(req.method==='OPTIONS') return new Response(null,{status:204,headers});
    const fail = status => new Response(null,{status,headers});
    if(!['GET','HEAD'].includes(req.method)) return fail(405);
    const path = url.pathname;
    const video = /^\/catalog\/[a-f0-9-]{36}\.mp4$/.test(path);
    if(!video && !/^\/ready\/[a-f0-9-]{36}\/[a-f0-9-]{36}$/.test(path)) return fail(404);
    if(!await authorized(env,path,url.searchParams.get('exp'),url.searchParams.get('sig'))) return fail(403);
    const key = path.slice(1);
    const head = await env.MEDIA.head(key);
    if(!head) return fail(404);
    const size = head.size;
    headers.set('Content-Type',video?'video/mp4':'image/webp');
    headers.set('Accept-Ranges','bytes');
    const range = req.headers.get('Range');
    let start = 0, end = size-1;
    if(range){
      const parts = /^bytes=(\d*)-(\d*)$/.exec(range);
      headers.set('Content-Range','bytes */'+size);
      if(!parts || (!parts[1]&&!parts[2])) return fail(416);
      start = parts[1] ? Number(parts[1]) : Math.max(0,size-Number(parts[2]));
      if(parts[1] && parts[2]) end = Math.min(end,Number(parts[2]));
      if(start>end) return fail(416);
      headers.set('Content-Range','bytes '+start+'-'+end+'/'+size);
    }
    const length = end-start+1;
    headers.set('Content-Length',String(length));
    const obj = req.method==='HEAD' ? head : await env.MEDIA.get(key,{range:{offset:start,length}});
    if(!obj) return fail(404);
    return new Response(obj.body??null,{headers,status:range?206:200});
  }
};
