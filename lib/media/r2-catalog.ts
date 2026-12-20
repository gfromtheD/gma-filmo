import {createHash, createHmac} from 'node:crypto';
import type {ProviderPlaybackContext} from './provider';
import type {MediaAssetRow} from '@/types/media-engine';
import type {PlaybackSource} from '@/types/playback';

const origin = 'https://catalogo.gma-filmo-media.workers.dev';

function signedPath(path: string, expiresAt: number) {
  const key = process.env.GMA_R2_SIGNING_KEY?.trim();
  if (!key) return null;
  const sig = createHmac('sha256',key).update(path+'|'+expiresAt).digest('hex');
  return origin+path+'?exp='+expiresAt+'&sig='+sig;
}

// Se llama después de autorizar la obra y comprobar su publicación.
export async function publishedPoster(asset: MediaAssetRow) {
  const path = '/ready/'+asset.owner_id+'/'+asset.id;
  if (asset.provider!=='r2' || asset.state!=='ready' || asset.metadata.mime!=='image/webp'
    || asset.metadata.storage_key!==path.slice(1) || !['poster_h','poster_v'].includes(asset.role)) return null;
  const url = signedPath(path,Date.now()+60000);
  if (!url) return null;
  const response = await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6000)});
  const size = Number(response.headers.get('content-length'));
  if (!response.ok || !size || size>4*1024**2) return null;
  const bytes = Buffer.from(await response.arrayBuffer());
  if (createHash('sha256').update(bytes).digest('hex')!==asset.metadata.normalized_sha256) return null;
  return {bytes,mimeType:'image/webp' as const};
}

// Solo se cambia de origen si ya existe un MP4 completo vinculado al mismo activo.
export async function catalogVideo(ctx: ProviderPlaybackContext): Promise<PlaybackSource|null> {
  const {asset,titleSlug,titleId,subtitles,posterUrl,thumbnails} = ctx;
  if (ctx.authorization!=='published-title' || !titleSlug || asset.provider!=='peertube'
    || asset.state!=='ready' || !['main','trailer','extras','intro'].includes(asset.role)) return null;
  const expiresAt = Date.now()+4*3600*1000;
  const url = signedPath('/catalog/'+asset.id+'.mp4',expiresAt);
  if (!url) return null;
  const response = await fetch(url,{method:'HEAD',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});
  if (!response.ok || response.headers.get('content-type')!=='video/mp4'
    || Number(response.headers.get('content-length'))!==asset.expected_input_bytes) return null;
  return {version:1,kind:'mp4',mimeType:'video/mp4',url,expiresAt,
    mediaId:asset.id,titleSlug,titleId,revision:asset.revision,subtitles,posterUrl,thumbnails,
    refreshUrl:asset.role==='main' ? '/api/titles/'+encodeURIComponent(titleSlug)+'/playback' : '/api/titles/'+encodeURIComponent(titleSlug)+'/media/'+asset.id+'/playback'};
}
