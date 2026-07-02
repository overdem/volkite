import { type NextRequest } from 'next/server';
import { getObjectBuffer } from '@/lib/r2';

// Public medya proxy — yalnızca galeri/blog önekleri (student media private kalır).
// R2 public bucket/domain gerekmeden görselleri sunar.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ key: string[] }> }) {
  const { key } = await params;
  const path = (key ?? []).map((s) => decodeURIComponent(s)).join('/');
  if (!path.startsWith('gallery/') && !path.startsWith('blog/')) {
    return new Response('Not found', { status: 404 });
  }
  const buf = await getObjectBuffer(path);
  if (!buf) return new Response('Not found', { status: 404 });

  const ext = path.split('.').pop()?.toLowerCase();
  const ct =
    ext === 'png' ? 'image/png'
    : ext === 'webp' ? 'image/webp'
    : ext === 'gif' ? 'image/gif'
    : ext === 'mp4' ? 'video/mp4'
    : ext === 'mov' ? 'video/quicktime'
    : ext === 'webm' ? 'video/webm'
    : 'image/jpeg';

  return new Response(new Uint8Array(buf), {
    headers: {
      'Content-Type': ct,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
