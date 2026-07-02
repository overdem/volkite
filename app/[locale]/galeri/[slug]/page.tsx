import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import { Link } from '@/i18n/navigation';
import { getAlbum, type Locale } from '@/lib/queries';
import { publicUrl } from '@/lib/r2';

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const album = await getAlbum(slug, locale as Locale);
  return {
    title: album ? `${album.title} | Galeri | Volkite` : 'Galeri | Volkite',
    description: album ? `${album.title} — Gökçeada Volkite galeri.` : undefined,
  };
}

export default async function AlbumPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const album = await getAlbum(slug, locale as Locale);
  if (!album) notFound();

  return (
    <>
      <Nav />
      <main style={{ fontFamily: 'Manrope, sans-serif', color: '#07283b', minHeight: '80vh' }}>
        <section style={{ background: '#07283b', color: '#fbf6ec', padding: 'clamp(100px,12vw,140px) clamp(20px,5vw,72px) clamp(40px,6vw,72px)' }}>
          <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
            <Link href="/galeri" style={{ color: '#9fc0cf', fontSize: '13px', textDecoration: 'none', fontWeight: 700 }}>← Galeri</Link>
            {album.category && <div style={{ color: '#14b8cf', fontWeight: 800, fontSize: '13px', letterSpacing: '.22em', textTransform: 'uppercase', margin: '16px 0 10px' }}>{album.category}</div>}
            <h1 style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: 'clamp(36px,5.5vw,72px)', lineHeight: 0.95, marginTop: album.category ? 0 : '16px' }}>{album.title}</h1>
            <p style={{ color: '#9fc0cf', fontSize: '14px', marginTop: '10px' }}>{album.count} kare</p>
          </div>
        </section>

        <section style={{ background: '#fbf6ec', padding: 'clamp(40px,6vw,80px) clamp(20px,5vw,72px)' }}>
          <div style={{ maxWidth: '1340px', margin: '0 auto' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))', gap: '12px' }}>
              {album.items.map((it) => {
                const url = publicUrl(it.key);
                if (!url) return null;
                return (
                  <div key={it.id} style={{ position: 'relative', aspectRatio: '1/1', borderRadius: '12px', overflow: 'hidden', background: '#eef1f4' }}>
                    {it.type === 'video' ? (
                      <video src={url} controls playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={url} alt={it.caption ?? album.title} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
