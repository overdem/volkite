import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import { Link } from '@/i18n/navigation';
import { getBlogPost, type Locale } from '@/lib/queries';
import { publicUrl } from '@/lib/r2';

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const post = await getBlogPost(slug, locale as Locale);
  if (!post) return { title: 'Blog | Volkite' };
  return {
    title: `${post.title} | Volkite Blog`,
    description: post.excerpt,
    openGraph: { title: post.title, description: post.excerpt, images: publicUrl(post.coverKey) ? [publicUrl(post.coverKey)!] : [] },
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const post = await getBlogPost(slug, locale as Locale);
  if (!post) notFound();

  const cover = publicUrl(post.coverKey);

  return (
    <>
      <Nav />
      <main style={{ fontFamily: 'Manrope, sans-serif', color: '#07283b' }}>
        {/* Hero cover */}
        <section style={{ position: 'relative', color: '#fbf6ec', padding: 'clamp(110px,13vw,160px) clamp(20px,5vw,72px) clamp(48px,7vw,90px)', overflow: 'hidden' }}>
          {cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt={post.title} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          )}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(6,33,49,.55) 0%,rgba(6,33,49,.9) 100%)' }} />
          <div style={{ maxWidth: '820px', margin: '0 auto', position: 'relative', zIndex: 1 }}>
            <Link href="/blog" style={{ color: '#9fc0cf', fontSize: '13px', textDecoration: 'none', fontWeight: 700 }}>← Blog</Link>
            {post.date && <div style={{ fontSize: '13px', color: '#9fc0cf', margin: '16px 0 10px' }}>{new Date(post.date).toLocaleDateString(locale === 'tr' ? 'tr-TR' : locale, { day: 'numeric', month: 'long', year: 'numeric' })}</div>}
            <h1 style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: 'clamp(34px,5vw,68px)', lineHeight: 0.98, textShadow: '0 2px 20px rgba(0,0,0,.4)' }}>{post.title}</h1>
            {post.excerpt && <p style={{ color: '#dceaf0', fontSize: 'clamp(16px,1.9vw,20px)', lineHeight: 1.6, marginTop: '16px', fontStyle: 'italic' }}>{post.excerpt}</p>}
          </div>
        </section>

        {/* Body */}
        <article style={{ background: '#fbf6ec', padding: 'clamp(48px,6vw,80px) clamp(20px,5vw,72px)' }}>
          <div style={{ maxWidth: '760px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '22px' }}>
            {post.blocks.map((b, i) => {
              if (b.type === 'img') {
                const m = post.media[(b.index ?? 1) - 1];
                const url = m ? publicUrl(m.key) : null;
                if (!url) return null;
                return (
                  <figure key={i} style={{ margin: 0 }}>
                    <div style={{ position: 'relative', borderRadius: '16px', overflow: 'hidden' }}>
                      {m.type === 'video' ? (
                        <video src={url} controls playsInline style={{ width: '100%', display: 'block' }} />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={url} alt={b.caption ?? post.title} loading="lazy" style={{ width: '100%', display: 'block' }} />
                      )}
                    </div>
                    {b.caption && <figcaption style={{ fontSize: '13px', color: '#8497a1', marginTop: '8px', textAlign: 'center' }}>{b.caption}</figcaption>}
                  </figure>
                );
              }
              if (b.type === 'h2') return <h2 key={i} style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: 'clamp(24px,3vw,36px)', color: '#07283b', lineHeight: 1.05, marginTop: '12px' }}>{b.text}</h2>;
              if (b.type === 'quote') return <blockquote key={i} style={{ borderLeft: '4px solid #14b8cf', paddingLeft: '18px', margin: 0, fontSize: '19px', fontStyle: 'italic', color: '#07283b', lineHeight: 1.6 }}>{b.text}</blockquote>;
              return <p key={i} style={{ fontSize: '17px', lineHeight: 1.8, color: '#3a5563', margin: 0 }}>{b.text}</p>;
            })}
          </div>
        </article>

        {/* CTA */}
        <section style={{ background: '#062131', color: '#fbf6ec', padding: 'clamp(48px,6vw,80px) clamp(20px,5vw,72px)', textAlign: 'center' }}>
          <div style={{ maxWidth: '620px', margin: '0 auto' }}>
            <h2 style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: 'clamp(26px,3.5vw,44px)', lineHeight: 1, marginBottom: '18px' }}>SEN DE RÜZGÂRA ÇIK</h2>
            <Link href="/#iletisim" style={{ display: 'inline-flex', background: '#ff6a3d', color: '#fff', fontWeight: 800, padding: '14px 30px', borderRadius: '12px', textDecoration: 'none', fontSize: '16px' }}>Rezervasyon Yap →</Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
