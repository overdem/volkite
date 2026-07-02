import type { Metadata } from 'next';
import Image from 'next/image';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import { Link } from '@/i18n/navigation';
import { getAlbums, type Locale } from '@/lib/queries';
import { publicUrl } from '@/lib/r2';

export const metadata: Metadata = {
  title: 'Galeri | Volkite Kitesurf Okulu',
  description: 'Gökçeada Kefaloz Koyundan eğitim, sürüş ve okul hayatından fotoğraflar.',
};

// Albüm yoksa gösterilecek varsayılan kareler
const FALLBACK: [string, string][] = [
  ['/images/hero-beach.jpg', 'Kefaloz Koyundan drone'],
  ['/images/egitim-kurs-1.jpg', 'Kitesurf dersi'],
  ['/images/egitim-kurs-3.jpg', 'Gökçeada kitesurf'],
  ['/images/egitim-kurs-5.jpg', 'Volkite okul'],
  ['/images/spot-kefaloz.jpg', 'Kefaloz koyu'],
  ['/images/spot-egitim-alani.jpg', 'Eğitim alanı'],
  ['/images/spot-plaj.jpg', 'Kitesurf plajı'],
  ['/images/hizmet-wakeboard.jpg', 'Wakeboard'],
];

export default async function GaleriPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const albums = await getAlbums(locale as Locale);

  return (
    <>
      <Nav />
      <main style={{ fontFamily: 'Manrope, sans-serif', color: '#07283b', minHeight: '80vh' }}>
        <section style={{ background: '#07283b', color: '#fbf6ec', padding: 'clamp(100px,12vw,140px) clamp(20px,5vw,72px) clamp(56px,8vw,112px)' }}>
          <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
            <div style={{ color: '#14b8cf', fontWeight: 800, fontSize: '13px', letterSpacing: '.22em', textTransform: 'uppercase', marginBottom: '16px' }}>GALERİ</div>
            <h1 style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: 'clamp(40px,6vw,84px)', lineHeight: 0.95, marginBottom: '22px' }}>SUDAN KARELER</h1>
            <p style={{ color: '#9fc0cf', fontSize: 'clamp(15px,1.8vw,18px)', lineHeight: 1.6, maxWidth: '600px' }}>
              Eğitimlerden, spottan ve Volkite hayatından anlar. Gökçeada Kefaloz Koyunun en güzel kareleri.
            </p>
          </div>
        </section>

        <section style={{ background: '#fbf6ec', padding: 'clamp(56px,7vw,96px) clamp(20px,5vw,72px)' }}>
          <div style={{ maxWidth: '1340px', margin: '0 auto' }}>
            {albums.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: '18px' }}>
                <style>{`.vk-gcard:hover img { transform: scale(1.05); }`}</style>
                {albums.map((a) => {
                  const cover = publicUrl(a.coverKey);
                  return (
                    <Link key={a.id} href={`/galeri/${a.slug}`} className="vk-gcard" style={{ display: 'block', textDecoration: 'none', borderRadius: '16px', overflow: 'hidden', border: '1px solid #ece1cc', background: '#fff' }}>
                      <div style={{ position: 'relative', aspectRatio: '4/3', overflow: 'hidden', background: '#eef1f4' }}>
                        {cover && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={cover} alt={a.title} style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform .35s ease' }} />
                        )}
                        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(6,33,49,0) 55%,rgba(6,33,49,.7) 100%)' }} />
                        <div style={{ position: 'absolute', left: '16px', right: '16px', bottom: '14px' }}>
                          {a.category && <div style={{ color: '#14b8cf', fontWeight: 800, fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', marginBottom: '4px' }}>{a.category}</div>}
                          <div style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: '22px', color: '#fbf6ec', lineHeight: 1 }}>{a.title}</div>
                          <div style={{ fontSize: '12px', color: '#9fc0cf', marginTop: '4px' }}>{a.count} kare</div>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: '14px' }}>
                <style>{`.vk-gitem:hover img { transform: scale(1.06); }`}</style>
                {FALLBACK.map(([src, alt]) => (
                  <div key={src} className="vk-gitem" style={{ position: 'relative', aspectRatio: '4/3', borderRadius: '12px', overflow: 'hidden' }}>
                    <Image src={src} alt={alt} fill style={{ objectFit: 'cover', transition: 'transform .35s ease' }} sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 300px" />
                  </div>
                ))}
              </div>
            )}

            <div style={{ textAlign: 'center', marginTop: '40px' }}>
              <p style={{ color: '#8497a1', marginBottom: '20px', fontSize: '15px' }}>
                Daha fazlası için{' '}
                <a href="https://www.instagram.com/volkite/" target="_blank" rel="noopener noreferrer" style={{ color: '#14b8cf', fontWeight: 700, textDecoration: 'none' }}>@volkite</a>
                &apos;yi takip edin!
              </p>
              <Link href="/" style={{ color: '#07283b', fontWeight: 700, textDecoration: 'none', fontSize: '14px' }}>← Ana Sayfa</Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
