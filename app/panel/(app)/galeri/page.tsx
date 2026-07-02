import { redirect } from 'next/navigation';
import { createAdminClient, getUserRole } from '@/lib/supabase-server';
import GalleryManager from './GalleryManager';

export default async function PanelGaleriPage() {
  const { role } = await getUserRole();
  if (role !== 'admin') redirect('/panel');

  const db = createAdminClient();
  const { data: albums } = await db
    .from('gallery_albums')
    .select('id, slug, title_tr, title_en, title_bg, title_ro, category, cover_key, sort, active, gallery_items(id, type, r2_key, caption, sort)')
    .order('sort')
    .order('created_at', { ascending: false });

  const mapped = (albums ?? []).map((a) => ({
    id: String(a.id),
    slug: String(a.slug),
    title_tr: String(a.title_tr ?? ''),
    title_en: (a.title_en as string | null) ?? '',
    title_bg: (a.title_bg as string | null) ?? '',
    title_ro: (a.title_ro as string | null) ?? '',
    category: (a.category as string | null) ?? '',
    cover_key: (a.cover_key as string | null) ?? null,
    active: !!a.active,
    items: ((a.gallery_items as unknown as { id: string; type: string; r2_key: string; caption: string | null; sort: number }[]) ?? [])
      .sort((x, y) => (x.sort ?? 0) - (y.sort ?? 0))
      .map((it) => ({ id: String(it.id), type: String(it.type), r2_key: String(it.r2_key), caption: (it.caption as string | null) ?? null })),
  }));

  const publicBase = process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? '';

  return (
    <div className="p-4 md:p-8 space-y-6">
      <header>
        <p className="text-xs uppercase tracking-wider text-[#14b8cf] font-bold">Galeri</p>
        <h1 className="text-2xl font-bold text-[#07283b]">Galeri Albümleri</h1>
      </header>
      <GalleryManager albums={mapped} publicBase={publicBase} />
    </div>
  );
}
