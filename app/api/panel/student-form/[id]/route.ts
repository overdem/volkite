import { type NextRequest } from 'next/server';
import { createAdminClient, getUserRole } from '@/lib/supabase-server';
import { getObjectBuffer } from '@/lib/r2';

// Öğrencinin taranmış kayıt formu — YALNIZ personel (admin/instructor) erişebilir.
// TC kimlik vb. hassas veri içerdiği için public /api/media proxy'sinden sunulmaz.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { role, userId } = await getUserRole();
  if (!userId || (role !== 'admin' && role !== 'instructor')) {
    return new Response('Yetkisiz', { status: 403 });
  }

  const { id } = await params;
  const db = createAdminClient();
  const { data: student } = await db
    .from('students')
    .select('form_image_key')
    .eq('id', id)
    .maybeSingle();

  const key = student?.form_image_key as string | null | undefined;
  if (!key) return new Response('Form yok', { status: 404 });

  const buf = await getObjectBuffer(key);
  if (!buf) return new Response('Bulunamadı', { status: 404 });

  const ext = key.split('.').pop()?.toLowerCase();
  const ct = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';

  return new Response(new Uint8Array(buf), {
    headers: {
      'Content-Type': ct,
      // Hassas — cache'leme, indeksleme yok
      'Cache-Control': 'private, no-store',
    },
  });
}
