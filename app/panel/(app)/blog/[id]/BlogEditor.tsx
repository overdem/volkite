'use client';

import { useState, useRef, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  updateBlogNotes, generateBlogPost, translateBlogPost, publishBlogPost, deleteBlogPost,
} from '../../../actions';

type Media = { key: string; type: string };
type Loc = Record<string, string>;
type Block = { type: string; text?: Loc; index?: number; caption?: Loc };
type Post = {
  id: string; slug: string | null; status: string; draft_notes: string;
  title: Loc; excerpt: Loc; blocks: Block[]; media: Media[];
  instagram: Record<string, unknown>;
};

function mediaUrl(base: string, key: string) {
  if (base) {
    const b = base.startsWith('http') ? base.replace(/\/$/, '') : `https://${base.replace(/\/$/, '')}`;
    return `${b}/${key}`;
  }
  return `/api/media/${key.split('/').map(encodeURIComponent).join('/')}`;
}

export default function BlogEditor({ post, publicBase }: { post: Post; publicBase: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [notes, setNotes] = useState(post.draft_notes);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const ig = post.instagram as { caption?: { tr?: string; en?: string }; hashtags?: string[]; mentions?: string[] };
  const hasContent = !!post.title?.tr;
  const translated = !!post.title?.en;

  async function upload(files: FileList) {
    setBusy(true);
    for (const file of Array.from(files)) {
      try {
        const type = file.type.startsWith('video') ? 'video' : 'photo';
        const pres = await fetch('/api/admin/blog-upload?step=presign', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ postId: post.id, filename: file.name, contentType: file.type || 'application/octet-stream' }),
        }).then((r) => r.json());
        if (!pres.uploadUrl) throw new Error(pres.error ?? 'presign');
        const put = await fetch(pres.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file });
        if (!put.ok) throw new Error('R2 PUT');
        await fetch('/api/admin/blog-upload?step=commit', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ postId: post.id, key: pres.key, type }),
        });
      } catch (e) { setMsg(`Yükleme hatası: ${(e as Error).message}`); }
    }
    setBusy(false);
    router.refresh();
  }

  function saveNotes() {
    startTransition(async () => { await updateBlogNotes(post.id, notes); setMsg('Notlar kaydedildi'); setTimeout(() => setMsg(''), 1500); });
  }

  function generate() {
    setMsg('AI yazıyor… (10-30 sn)');
    startTransition(async () => {
      try {
        await updateBlogNotes(post.id, notes);
        const res = await generateBlogPost(post.id);
        if (res?.error) setMsg(`AI hatası: ${res.error}`);
        else setMsg('Türkçe içerik üretildi ✓');
        router.refresh();
      } catch (e) {
        setMsg(`Hata: ${(e as Error).message}`);
      }
    });
  }

  function translate() {
    setMsg('Çevriliyor… (10-30 sn)');
    startTransition(async () => {
      try {
        const res = await translateBlogPost(post.id);
        if (res?.error) setMsg(`Çeviri hatası: ${res.error}`);
        else setMsg('Diğer dillere çevrildi ✓');
        router.refresh();
      } catch (e) {
        setMsg(`Hata: ${(e as Error).message}`);
      }
    });
  }

  function togglePublish() {
    startTransition(async () => {
      const res = await publishBlogPost(post.id, post.status !== 'published');
      if (res?.error) setMsg(res.error);
      router.refresh();
    });
  }

  function remove() {
    if (!confirm('Yazıyı ve tüm medyasını sil?')) return;
    startTransition(async () => { await deleteBlogPost(post.id); router.push('/panel/blog'); });
  }

  const igBlock = ig?.caption?.tr
    ? `${ig.caption.tr}\n\n${(ig.hashtags ?? []).join(' ')}\n${(ig.mentions ?? []).join(' ')}`
    : '';

  function copyIg() {
    navigator.clipboard.writeText(igBlock).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={() => router.push('/panel/blog')} className="text-sm text-[#8497a1]">← Blog</button>
        <div className="flex items-center gap-2">
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${post.status === 'published' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
            {post.status === 'published' ? 'Yayında' : 'Taslak'}
          </span>
          <button type="button" onClick={togglePublish} disabled={pending} className="text-sm font-bold px-3 py-1.5 rounded-lg bg-[#14b8cf] text-[#062131] disabled:opacity-60">
            {post.status === 'published' ? 'Yayından kaldır' : 'Yayınla'}
          </button>
          <button type="button" onClick={remove} disabled={pending} className="text-sm text-red-600">Sil</button>
        </div>
      </div>

      {msg && <p className="text-sm text-[#14b8cf]">{msg}</p>}

      {/* Medya */}
      <div className="bg-white rounded-2xl shadow-sm p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-[#07283b] text-sm">Medya ({post.media.length})</h2>
          <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="text-xs font-bold text-[#14b8cf]">{busy ? 'Yükleniyor…' : '+ Foto/Video Yükle'}</button>
          <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { if (e.target.files?.length) upload(e.target.files); e.target.value = ''; }} />
        </div>
        {post.media.length > 0 && (
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
            {post.media.map((m, i) => (
              <div key={m.key} className="relative aspect-square rounded-lg overflow-hidden bg-[#eef1f4]">
                {m.type === 'video'
                  ? <video src={mediaUrl(publicBase, m.key)} className="w-full h-full object-cover" muted />
                  // eslint-disable-next-line @next/next/no-img-element
                  : <img src={mediaUrl(publicBase, m.key)} alt="" className="w-full h-full object-cover" />}
                <span className="absolute top-1 left-1 text-[10px] font-bold text-[#062131] bg-[#14b8cf] rounded px-1">{i + 1}</span>
              </div>
            ))}
          </div>
        )}
        <p className="text-xs text-[#8497a1]">Görseller numaralarına göre AI tarafından metne yerleştirilir.</p>
      </div>

      {/* Taslak notları + AI */}
      <div className="bg-white rounded-2xl shadow-sm p-5 space-y-3">
        <h2 className="font-semibold text-[#07283b] text-sm">Konu Notları</h2>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={saveNotes}
          rows={6}
          placeholder="Yazmak istediğin konu hakkında birkaç not… (ham, dağınık olabilir — AI düzenler)"
          className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm resize-none"
        />
        <button type="button" onClick={generate} disabled={pending || busy || !notes.trim()} className="bg-[#ff6a3d] text-white font-bold text-sm px-5 py-2.5 rounded-lg disabled:opacity-60">
          {pending ? 'AI yazıyor…' : hasContent ? '↻ Türkçe’yi Yeniden Üret' : '✨ AI ile Oluştur (Türkçe)'}
        </button>
        {hasContent && <p className="text-xs text-[#8497a1]">Önce Türkçe üretilir. Aşağıdaki önizlemeyi onayladıktan sonra diğer dillere çevir.</p>}
      </div>

      {/* Türkçe onayı sonrası çeviri */}
      {hasContent && (
        <div className="bg-white rounded-2xl shadow-sm p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-[#07283b] text-sm">Diğer Diller</h2>
            <p className="text-xs text-[#8497a1] mt-0.5">
              {translated ? 'EN / BG / RO çevirileri hazır ✓' : 'Henüz yalnızca Türkçe. Onayladıysan çevir.'}
            </p>
          </div>
          <button type="button" onClick={translate} disabled={pending} className="bg-[#14b8cf] text-[#062131] font-bold text-sm px-5 py-2.5 rounded-lg disabled:opacity-60">
            {pending ? 'Çevriliyor…' : translated ? '↻ Çevirileri Güncelle' : '🌐 Diğer Dillere Çevir'}
          </button>
        </div>
      )}

      {/* Üretilen içerik önizleme */}
      {hasContent && (
        <div className="bg-white rounded-2xl shadow-sm p-5 space-y-3">
          <h2 className="font-semibold text-[#07283b] text-sm">Önizleme (TR)</h2>
          <div className="text-xs text-[#8497a1]">/blog/{post.slug}</div>
          <h3 className="text-xl font-bold text-[#07283b]" style={{ fontFamily: 'Anton, sans-serif' }}>{post.title?.tr}</h3>
          <p className="text-sm text-[#3a5563] italic">{post.excerpt?.tr}</p>
          <div className="space-y-2 border-t border-[#eef1f4] pt-3">
            {post.blocks.map((b, i) => {
              if (b.type === 'img') {
                const m = post.media[(b.index ?? 1) - 1];
                return m ? (
                  <div key={i} className="text-xs text-[#8497a1]">🖼️ Görsel {b.index}{b.caption?.tr ? ` — ${b.caption.tr}` : ''}</div>
                ) : <div key={i} className="text-xs text-red-500">Görsel {b.index} (eksik)</div>;
              }
              if (b.type === 'h2') return <h4 key={i} className="font-bold text-[#07283b]">{b.text?.tr}</h4>;
              if (b.type === 'quote') return <blockquote key={i} className="border-l-4 border-[#14b8cf] pl-3 text-[#3a5563] italic">{b.text?.tr}</blockquote>;
              return <p key={i} className="text-sm text-[#3a5563] leading-relaxed">{b.text?.tr}</p>;
            })}
          </div>
          <p className="text-[11px] text-[#8497a1]">EN / BG / RO çevirileri de üretildi ve site dilinde gösterilir.</p>
        </div>
      )}

      {/* Instagram önerisi */}
      {igBlock && (
        <div className="bg-white rounded-2xl shadow-sm p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-[#07283b] text-sm">📸 Instagram Gönderi Önerisi</h2>
            <button type="button" onClick={copyIg} className="text-xs font-bold text-[#14b8cf]">{copied ? 'Kopyalandı ✓' : 'Kopyala'}</button>
          </div>
          <pre className="whitespace-pre-wrap text-sm text-[#3a5563] bg-[#eef1f4] rounded-lg p-3 font-body">{igBlock}</pre>
          {ig?.caption?.en && (
            <details className="text-sm text-[#3a5563]">
              <summary className="cursor-pointer text-xs text-[#8497a1]">İngilizce metin</summary>
              <p className="mt-2">{ig.caption.en}</p>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
