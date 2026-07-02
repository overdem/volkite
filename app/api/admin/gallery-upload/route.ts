import { NextResponse, type NextRequest } from 'next/server';
import { getUserRole, createAdminClient } from '@/lib/supabase-server';
import { signedUploadUrl, buildGalleryKey, r2Configured } from '@/lib/r2';

// İki aşamalı galeri yüklemesi:
// 1) POST ?step=presign  { albumId, filename, contentType } → { uploadUrl, key }
//    (tarayıcı doğrudan R2'ye PUT eder — video için body limiti yok)
// 2) POST ?step=commit   { albumId, key, type, caption } → { ok, itemId }
export async function POST(req: NextRequest) {
  const { role, userId } = await getUserRole();
  if (role !== 'admin' || !userId) {
    return NextResponse.json({ error: 'Yetkisiz' }, { status: 403 });
  }
  if (!r2Configured()) {
    return NextResponse.json({ error: 'R2 yapılandırılmamış.' }, { status: 500 });
  }

  const step = req.nextUrl.searchParams.get('step') ?? 'presign';
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Geçersiz JSON' }, { status: 400 });
  }

  if (step === 'presign') {
    const albumId = String(body.albumId ?? '');
    const filename = String(body.filename ?? '');
    const contentType = String(body.contentType ?? 'application/octet-stream');
    if (!albumId || !filename) {
      return NextResponse.json({ error: 'albumId ve filename gerekli' }, { status: 400 });
    }
    const key = buildGalleryKey(albumId, filename);
    const uploadUrl = await signedUploadUrl(key, contentType);
    if (!uploadUrl) {
      return NextResponse.json({ error: 'Presigned URL üretilemedi' }, { status: 500 });
    }
    return NextResponse.json({ uploadUrl, key });
  }

  if (step === 'commit') {
    const albumId = String(body.albumId ?? '');
    const key = String(body.key ?? '');
    const type = body.type === 'video' ? 'video' : 'photo';
    const caption = body.caption ? String(body.caption) : null;
    if (!albumId || !key) {
      return NextResponse.json({ error: 'albumId ve key gerekli' }, { status: 400 });
    }
    const db = createAdminClient();
    const { data, error } = await db
      .from('gallery_items')
      .insert({ album_id: albumId, type, r2_key: key, caption })
      .select('id')
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Albümün kapağı yoksa ilk item'i kapak yap
    const { data: album } = await db.from('gallery_albums').select('cover_key').eq('id', albumId).maybeSingle();
    if (album && !album.cover_key) {
      await db.from('gallery_albums').update({ cover_key: key }).eq('id', albumId);
    }
    return NextResponse.json({ ok: true, itemId: data.id });
  }

  return NextResponse.json({ error: 'Geçersiz step' }, { status: 400 });
}
