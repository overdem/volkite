import type { Metadata } from 'next';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import { Link } from '@/i18n/navigation';
import { getBlogPosts, type Locale } from '@/lib/queries';
import { publicUrl } from '@/lib/r2';

export const metadata: Metadata = {
  title: 'Blog | Volkite Kitesurf Okulu',
  description: 'Kitesurf tüyoları, Gökçeada haberleri ve rüzgar rehberleri.',
};

export default async function BlogPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const posts = await getBlogPosts(locale as Locale);

  return (
    <>
      <Nav />
      <main style={{ fontFamily: 'Manrope, sans-serif', color: '#07283b', minHeight: '80vh' }}>
        <section style={{ background: '#07283b', color: '#fbf6ec', padding: 'clamp(100px,12vw,140px) clamp(20px,5vw,72px) clamp(56px,8vw,112px)' }}>
          <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
            <div style={{ color: '#14b8cf', fontWeight: 800, fontSize: '13px', letterSpacing: '.22em', textTransform: 'uppercase', marginBottom: '16px' }}>BLOG</div>
            <h1 style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: 'clamp(40px,6vw,84px)', lineHeight: 0.95, marginBottom: '22px' }}>RÜZGAR & KİTE HABERLERİ</h1>
            <p style={{ color: '#9fc0cf', fontSize: 'clamp(15px,1.8vw,18px)', lineHeight: 1.6, maxWidth: '600px' }}>Kitesurf tüyoları, Gökçeada haberleri, sezon yorumları ve daha fazlası.</p>
          </div>
        </section>

        <section style={{ background: '#fbf6ec', padding: 'clamp(56px,7vw,96px) clamp(20px,5vw,72px)' }}>
          <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
            {posts.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: '22px' }}>
                <style>{`.vk-bcard:hover img{transform:scale(1.05)}`}</style>
                {posts.map((p) => {
                  const cover = publicUrl(p.coverKey);
                  return (
                    <Link key={p.slug} href={`/blog/${p.slug}`} className="vk-bcard" style={{ display: 'block', textDecoration: 'none', background: '#fff', border: '1px solid #ece1cc', borderRadius: '16px', overflow: 'hidden' }}>
                      <div style={{ position: 'relative', aspectRatio: '16/10', overflow: 'hidden', background: '#eef1f4' }}>
                        {cover && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={cover} alt={p.title} style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform .35s ease' }} />
                        )}
                      </div>
                      <div style={{ padding: '20px 22px 24px' }}>
                        {p.date && <div style={{ fontSize: '12px', color: '#8497a1', marginBottom: '8px' }}>{new Date(p.date).toLocaleDateString(locale === 'tr' ? 'tr-TR' : locale, { day: 'numeric', month: 'long', year: 'numeric' })}</div>}
                        <h2 style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: '22px', color: '#07283b', lineHeight: 1.1, marginBottom: '10px' }}>{p.title}</h2>
                        <p style={{ fontSize: '14px', lineHeight: 1.6, color: '#3a5563', margin: 0 }}>{p.excerpt}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div style={{ maxWidth: '800px', margin: '0 auto', textAlign: 'center' }}>
                <div style={{ fontSize: '64px', marginBottom: '24px' }}>🤙</div>
                <h2 style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: 'clamp(26px,3.5vw,44px)', color: '#07283b', marginBottom: '16px' }}>YAKINDA!</h2>
                <p style={{ fontSize: '17px', lineHeight: 1.7, color: '#3a5563' }}>Blog içeriklerimiz hazırlanıyor — kitesurf rehberleri, Gökçeada ipuçları ve sezon yorumları çok yakında burada.</p>
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
