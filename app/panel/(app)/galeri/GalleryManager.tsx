'use client';

import { useState, useRef, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createAlbum, updateAlbum, deleteAlbum, deleteGalleryItem, setAlbumCover } from '../../actions';

type Item = { id: string; type: string; r2_key: string; caption: string | null };
type Album = {
  id: string; slug: string; title_tr: string; title_en: string; title_bg: string; title_ro: string;
  category: string; cover_key: string | null; active: boolean; items: Item[];
};

function mediaUrl(base: string, key: string) {
  if (base) {
    const b = base.startsWith('http') ? base.replace(/\/$/, '') : `https://${base.replace(/\/$/, '')}`;
    return `${b}/${key}`;
  }
  return `/api/media/${key.split('/').map(encodeURIComponent).join('/')}`;
}

export default function GalleryManager({ albums, publicBase }: { albums: Album[]; publicBase: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [showNew, setShowNew] = useState(false);
  const [titleTr, setTitleTr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [category, setCategory] = useState('');
  const [err, setErr] = useState('');

  function create() {
    if (!titleTr.trim()) { setErr('Başlık gerekli'); return; }
    setErr('');
    startTransition(async () => {
      const res = await createAlbum({ title_tr: titleTr, title_en: titleEn, category });
      if (res?.error) { setErr(res.error); return; }
      setTitleTr(''); setTitleEn(''); setCategory(''); setShowNew(false);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {!showNew ? (
        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="bg-[#14b8cf] text-[#062131] font-bold text-sm px-4 py-2 rounded-lg hover:bg-[#0fa3b8]"
        >
          + Yeni Albüm
        </button>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-[#8497a1] mb-1">Başlık (TR)</label>
              <input value={titleTr} onChange={(e) => setTitleTr(e.target.value)} className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs text-[#8497a1] mb-1">Başlık (EN, opsiyonel)</label>
              <input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs text-[#8497a1] mb-1">Kategori (opsiyonel)</label>
              <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="ör. Eğitim, Etkinlik" className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm" />
            </div>
          </div>
          {err && <p className="text-sm text-red-600">{err}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={create} disabled={pending} className="bg-[#14b8cf] text-[#062131] font-bold px-5 py-2 rounded-lg text-sm disabled:opacity-60">Oluştur</button>
            <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 text-[#8497a1] text-sm">Vazgeç</button>
          </div>
        </div>
      )}

      {albums.map((a) => (
        <AlbumCard key={a.id} album={a} publicBase={publicBase} />
      ))}
      {albums.length === 0 && (
        <div className="bg-white rounded-2xl p-8 text-center text-[#8497a1] text-sm shadow-sm">Henüz albüm yok.</div>
      )}
    </div>
  );
}

function AlbumCard({ album, publicBase }: { album: Album; publicBase: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  async function uploadFiles(files: FileList) {
    setBusy(true);
    let done = 0;
    for (const file of Array.from(files)) {
      setProgress(`Yükleniyor ${done + 1}/${files.length}…`);
      try {
        const type = file.type.startsWith('video') ? 'video' : 'photo';
        const pres = await fetch('/api/admin/gallery-upload?step=presign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ albumId: album.id, filename: file.name, contentType: file.type || 'application/octet-stream' }),
        }).then((r) => r.json());
        if (!pres.uploadUrl) throw new Error(pres.error ?? 'presign hatası');
        const put = await fetch(pres.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file });
        if (!put.ok) throw new Error('R2 PUT hatası');
        await fetch('/api/admin/gallery-upload?step=commit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ albumId: album.id, key: pres.key, type }),
        });
        done++;
      } catch (e) {
        setProgress(`Hata: ${(e as Error).message}`);
      }
    }
    setBusy(false);
    setProgress('');
    router.refresh();
  }

  function removeItem(id: string) {
    if (!confirm('Bu medyayı sil?')) return;
    startTransition(async () => { await deleteGalleryItem(id); router.refresh(); });
  }
  function makeCover(key: string) {
    startTransition(async () => { await setAlbumCover(album.id, key); router.refresh(); });
  }
  function toggleActive() {
    startTransition(async () => { await updateAlbum(album.id, { active: !album.active }); router.refresh(); });
  }
  function remove() {
    if (!confirm('Albümü ve tüm medyasını sil?')) return;
    startTransition(async () => { await deleteAlbum(album.id); router.refresh(); });
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm p-5 space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-[#07283b]">{album.title_tr}</h2>
            {album.category && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#eef1f4] text-[#3a5563]">{album.category}</span>}
            {!album.active && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">gizli</span>}
          </div>
          <p className="text-xs text-[#8497a1] mt-0.5">/galeri/{album.slug} · {album.items.length} medya</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="bg-[#14b8cf] text-[#062131] font-bold text-xs px-3 py-1.5 rounded-lg disabled:opacity-60">
            {busy ? (progress || 'Yükleniyor…') : '+ Medya Yükle'}
          </button>
          <button type="button" onClick={toggleActive} disabled={pending} className="text-xs text-[#8497a1]">{album.active ? 'Gizle' : 'Yayınla'}</button>
          <button type="button" onClick={remove} disabled={pending} className="text-xs text-red-600">Sil</button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*"
            multiple
            hidden
            onChange={(e) => { if (e.target.files?.length) uploadFiles(e.target.files); e.target.value = ''; }}
          />
        </div>
      </div>

      {album.items.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
          {album.items.map((it) => (
            <div key={it.id} className="relative aspect-square rounded-lg overflow-hidden bg-[#eef1f4] group">
              {it.type === 'video' ? (
                <video src={mediaUrl(publicBase, it.r2_key)} className="w-full h-full object-cover" muted />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mediaUrl(publicBase, it.r2_key)} alt={it.caption ?? ''} className="w-full h-full object-cover" />
              )}
              <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 p-1 opacity-0 group-hover:opacity-100 transition-opacity bg-gradient-to-t from-black/60">
                <button type="button" onClick={() => makeCover(it.r2_key)} disabled={pending} className="text-[10px] font-bold text-white bg-black/40 rounded px-1.5 py-0.5" title="Kapak yap">★</button>
                <button type="button" onClick={() => removeItem(it.id)} disabled={pending} className="text-[10px] font-bold text-white bg-red-600/80 rounded px-1.5 py-0.5">✕</button>
              </div>
              {album.cover_key === it.r2_key && (
                <span className="absolute top-1 left-1 text-[9px] font-bold text-[#062131] bg-[#14b8cf] rounded px-1">Kapak</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
