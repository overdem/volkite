import { NextResponse, type NextRequest } from 'next/server';
import { getUserRole, createAdminClient } from '@/lib/supabase-server';
import { signedUploadUrl, buildBlogKey, r2Configured } from '@/lib/r2';

// 1) POST ?step=presign  { postId, filename, contentType } → { uploadUrl, key }
// 2) POST ?step=commit   { postId, key, type } → { ok, media }
export async function POST(req: NextRequest) {
  const { role } = await getUserRole();
  if (role !== 'admin') return NextResponse.json({ error: 'Yetkisiz' }, { status: 403 });
  if (!r2Configured()) return NextResponse.json({ error: 'R2 yapılandırılmamış.' }, { status: 500 });

  const step = req.nextUrl.searchParams.get('step') ?? 'presign';
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Geçersiz JSON' }, { status: 400 });

  if (step === 'presign') {
    const postId = String(body.postId ?? '');
    const filename = String(body.filename ?? '');
    const contentType = String(body.contentType ?? 'application/octet-stream');
    if (!postId || !filename) return NextResponse.json({ error: 'postId ve filename gerekli' }, { status: 400 });
    const key = buildBlogKey(postId, filename);
    const uploadUrl = await signedUploadUrl(key, contentType);
    if (!uploadUrl) return NextResponse.json({ error: 'Presigned URL üretilemedi' }, { status: 500 });
    return NextResponse.json({ uploadUrl, key });
  }

  if (step === 'commit') {
    const postId = String(body.postId ?? '');
    const key = String(body.key ?? '');
    const type = body.type === 'video' ? 'video' : 'photo';
    if (!postId || !key) return NextResponse.json({ error: 'postId ve key gerekli' }, { status: 400 });
    const db = createAdminClient();
    const { data: post } = await db.from('blog_posts').select('media, cover_key').eq('id', postId).maybeSingle();
    if (!post) return NextResponse.json({ error: 'Yazı bulunamadı' }, { status: 404 });
    const media = ((post.media as unknown as { key: string; type: string }[]) ?? []).concat({ key, type });
    const patch: Record<string, unknown> = { media };
    if (!post.cover_key && type === 'photo') patch.cover_key = key;
    const { error } = await db.from('blog_posts').update(patch).eq('id', postId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, media });
  }

  return NextResponse.json({ error: 'Geçersiz step' }, { status: 400 });
}
