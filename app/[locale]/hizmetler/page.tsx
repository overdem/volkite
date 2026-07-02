import Image from 'next/image';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'services_page' });
  return {
    title: t('h1'),
    description: t('subtitle'),
  };
}

// ─── Hizmetler (içerik orijinal volkite.com'dan; fiyatlar güncel) ──────────────
type Service = { no: string; id: string; title: string; image: string; desc: string };

const SERVICES: Service[] = [
  {
    no: '01',
    id: 'satis',
    title: 'Ekipman Satış',
    image: '/images/hizmet-slingshot2.jpg',
    desc: 'Eğitim biterken kendinize yeni ya da kullanılmış Slingshot ekipmanlardan almayı unutmayın. Yetkili Slingshot bayi olarak her m² kite ve board okulumuzda mevcut — size en uygun ekipmanı seçmenizde yardımcı oluyoruz.',
  },
  {
    no: '02',
    id: 'kiralama',
    title: 'Ekipman Kiralama',
    image: '/images/hizmet-kiralama.jpg',
    desc: 'Hava her an değişebilir ve ihtiyacınız olan kite tam o an bizde. Gereken tüm ekipmanı okulumuzdan kiralayabilirsiniz — kite, board ve harness dahil tam set günlük 80€. Ekipman seçiminde eğitmenlerimiz yardımcı olur.',
  },
  {
    no: '03',
    id: 'depolama',
    title: 'Ekipman Depolama',
    image: '/images/hizmet-depolama.jpg',
    desc: 'Sürekli ekipman taşımanıza gerek yok; bir dahaki ziyaretinize kadar malzemenizi güvenli, kilitli depomuzda misafir ediyoruz. Depolama günlük 5€.',
  },
  {
    no: '04',
    id: 'tamir',
    title: 'Ekipman Tamir',
    image: '/images/hizmet-tamir.jpg',
    desc: 'Hasar gören ekipmanınızı Volkite\'a getirin! Tatiliniz kabusa dönmesin — hızlı tamir servisimizle, küçük onarımlardan büyük yamalara kadar sağlam malzemenize çabucak kavuşun.',
  },
  {
    no: '05',
    id: 'safari',
    title: 'Kitesurf Safari',
    image: '/images/hizmet-rescue.jpg',
    desc: '2 saatlik downwind maceraya hazır olun! Bot ve BB Talkin telsizle iletişim kesilmeden Gökçeada\'nın farklı sahillerinde kitesurf deneyimleyin. Fiyatlar güzergah ve grup büyüklüğüne göre değişir.',
  },
  {
    no: '06',
    id: 'wakeboard',
    title: 'Wakeboard',
    image: '/images/hizmet-wakeboard.jpg',
    desc: 'Rüzgâr bitse de eğlence devam! Tekne arkasında kendi ekipmanınla wakeboard yapabilir ya da yeni kitesurf sürüş tekniklerini öğrenebilirsin.',
  },
  {
    no: '07',
    id: 'masaj',
    title: 'Masaj Terapi',
    image: '/images/hizmet-masaj.jpg',
    desc: 'Tüm gün sörf yorucu olabilir; ertesi güne hazır olmak için kendini ödüllendirmeyi unutma. Klasik, spor, Thai, iç organ ve daha birçok seçenekle uzman masör ekibimiz sahada.',
  },
];

// Kiralama & depolama (güncel fiyatlar)
const RENTAL = [
  { name: 'Tam Set Kiralama', desc: 'Kite + board + harness', price: '80€/gün' },
  { name: 'Ekipman Depolama', desc: 'Güvenli, kolay erişimli kilitli depo', price: '5€/gün' },
  { name: 'Tesis Kullanımı', desc: 'Otopark, sıcak duş, wifi, deck, şarj, kompresör, beachvolley', price: '10€/gün*' },
];

// Masaj & wellness (güncel fiyatlar)
const MASSAGE = [
  { name: 'Klasik Masaj', dur1: '1 saat', price1: '40€', dur2: '30 dk', price2: '25€' },
  { name: 'Spor Masajı', dur1: '1 saat', price1: '40€', dur2: '30 dk', price2: '25€' },
  { name: 'İç Organ Masajı', dur1: '45 dk', price1: '65€', dur2: null, price2: null },
  { name: 'Duygu Boşaltım Masajı', dur1: '1 saat', price1: '70€', dur2: null, price2: null },
  { name: 'Thai Masajı', dur1: '1 saat', price1: '50€', dur2: null, price2: null },
  { name: 'Face Lifting Masajı', dur1: '20 dk', price1: '25€', dur2: null, price2: null },
  { name: 'Ayak Masajı', dur1: '30 dk', price1: '30€', dur2: null, price2: null },
];

export default async function HizmetlerPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'services_page' });

  return (
    <>
      <Nav />
      <main style={{ fontFamily: 'Manrope, sans-serif', color: '#07283b' }}>
        {/* Hero */}
        <section style={{ position: 'relative', color: '#fbf6ec', padding: 'clamp(110px,13vw,150px) clamp(20px,5vw,72px) clamp(60px,8vw,110px)', overflow: 'hidden' }}>
          <Image
            src="/images/hizmet-kiralama.jpg"
            alt="Volkite kitesurf hizmetleri — Gökçeada"
            fill
            style={{ objectFit: 'cover', objectPosition: 'center 45%', filter: 'saturate(1.2) contrast(1.08) brightness(1.04)' }}
            priority
            sizes="100vw"
          />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg,rgba(6,33,49,.82) 0%,rgba(6,33,49,.45) 42%,rgba(6,33,49,.05) 72%,rgba(6,33,49,0) 100%)' }} />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(6,33,49,.28) 0%,rgba(6,33,49,0) 30%,rgba(6,33,49,0) 60%,rgba(6,33,49,.55) 100%)' }} />
          <div style={{ maxWidth: '1240px', margin: '0 auto', position: 'relative', zIndex: 1 }}>
            <div style={{ color: '#14b8cf', fontWeight: 800, fontSize: '13px', letterSpacing: '.22em', textTransform: 'uppercase', marginBottom: '16px' }}>
              {t('kicker')}
            </div>
            <h1 style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: 'clamp(42px,7vw,96px)', lineHeight: 0.92, marginBottom: '22px', textShadow: '0 4px 30px rgba(0,0,0,.4)' }}>
              {t('h1')}
            </h1>
            <p style={{ color: '#dceaf0', fontSize: 'clamp(16px,1.9vw,20px)', lineHeight: 1.6, maxWidth: '620px', marginBottom: '30px' }}>
              {t('subtitle')}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              {[
                ['Tam set kiralama', '80€/gün'],
                ['Depolama', '5€/gün'],
                ['Masaj', '25€\'den'],
              ].map(([label, price]) => (
                <div key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,.1)', border: '1px solid rgba(255,255,255,.2)', borderRadius: '999px', padding: '8px 16px', backdropFilter: 'blur(6px)' }}>
                  <span style={{ fontSize: '13px', color: '#dceaf0' }}>{label}</span>
                  <span style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: '16px', color: '#14b8cf' }}>{price}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Intro */}
        <section style={{ background: '#fbf6ec', padding: 'clamp(56px,7vw,90px) clamp(20px,5vw,72px)' }}>
          <div style={{ maxWidth: '820px', margin: '0 auto', textAlign: 'center' }}>
            <div style={{ color: '#14b8cf', fontWeight: 800, fontSize: '13px', letterSpacing: '.22em', textTransform: 'uppercase', marginBottom: '20px' }}>
              Okulda Her Şey Bir Arada
            </div>
            <h2 style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: 'clamp(28px,4vw,48px)', lineHeight: 1, color: '#07283b', marginBottom: '22px' }}>
              SADECE EĞİTİM DEĞİL
            </h2>
            <p style={{ fontSize: '18px', lineHeight: 1.8, color: '#3a5563' }}>
              Ekipman satışından kiralamaya, depolamadan tamire, kitesurf safarisinden masaja kadar — bir kitesurf tatilinde ihtiyacın olan her şey tek çatı altında. Rüzgâr olsun ya da olmasın, Volkite’ta günün dolu geçer.
            </p>
          </div>
        </section>

        {/* Services grid — image cards */}
        <section style={{ background: '#062131', color: '#fbf6ec', padding: 'clamp(56px,7vw,96px) clamp(20px,5vw,72px)' }}>
          <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
            <div style={{ color: '#14b8cf', fontWeight: 800, fontSize: '13px', letterSpacing: '.22em', textTransform: 'uppercase', marginBottom: '16px', textAlign: 'center' }}>
              Tüm Hizmetler
            </div>
            <h2 style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: 'clamp(26px,3.5vw,46px)', lineHeight: 1, marginBottom: '48px', textAlign: 'center' }}>
              VOLKITE HİZMET YELPAZESİ
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: '20px' }}>
              {SERVICES.map((s) => (
                <div
                  key={s.no}
                  id={s.id}
                  style={{ background: '#0c3346', border: '1px solid rgba(255,255,255,.08)', borderRadius: '18px', overflow: 'hidden', display: 'flex', flexDirection: 'column', scrollMarginTop: '80px' }}
                >
                  <div style={{ position: 'relative', aspectRatio: '4/3' }}>
                    <Image src={s.image} alt={s.title} fill style={{ objectFit: 'cover' }} sizes="(max-width:768px) 100vw, 380px" />
                    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(12,51,70,0) 55%,rgba(12,51,70,.6) 100%)' }} />
                    <span style={{ position: 'absolute', top: '14px', left: '16px', fontFamily: 'Anton, Impact, sans-serif', fontSize: '18px', color: '#062131', background: '#14b8cf', width: '34px', height: '34px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {s.no}
                    </span>
                  </div>
                  <div style={{ padding: '22px 24px 26px' }}>
                    <h3 style={{ fontSize: '19px', fontWeight: 800, marginBottom: '10px', color: '#fbf6ec' }}>{s.title}</h3>
                    <p style={{ fontSize: '14.5px', lineHeight: 1.65, color: '#bcd4de', margin: 0 }}>{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Kiralama & Depolama fiyatları */}
        <section style={{ background: '#fbf6ec', padding: 'clamp(56px,7vw,96px) clamp(20px,5vw,72px)' }}>
          <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
            <div style={{ color: '#14b8cf', fontWeight: 800, fontSize: '13px', letterSpacing: '.22em', textTransform: 'uppercase', marginBottom: '16px' }}>
              {t('rental_title')}
            </div>
            <h2 style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: 'clamp(26px,3.5vw,44px)', lineHeight: 0.98, color: '#07283b', marginBottom: '36px' }}>
              KİRALAMA VE DEPOLAMA FİYATLARI
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: '18px', marginBottom: '24px' }}>
              {RENTAL.map((item) => (
                <div
                  key={item.name}
                  style={{ background: '#fff', border: '1px solid #ece1cc', borderRadius: '16px', padding: '26px', display: 'flex', flexDirection: 'column', gap: '8px' }}
                >
                  <div style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: '22px', color: '#07283b' }}>{item.name}</div>
                  <div style={{ color: '#3a5563', fontSize: '14px', lineHeight: 1.5, flex: 1 }}>{item.desc}</div>
                  <div style={{ fontWeight: 800, fontSize: '20px', color: '#ff6a3d', marginTop: '4px' }}>{item.price}</div>
                </div>
              ))}
            </div>
            <p style={{ color: '#3a5563', fontSize: '13px' }}>* Öğrencilik günlerinde bedelsiz.</p>
          </div>
        </section>

        {/* Masaj & Wellness fiyat listesi */}
        <section id="masaj-fiyat" style={{ background: '#07283b', color: '#fbf6ec', padding: 'clamp(56px,7vw,96px) clamp(20px,5vw,72px)', scrollMarginTop: '80px' }}>
          <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
            <div style={{ color: '#14b8cf', fontWeight: 800, fontSize: '13px', letterSpacing: '.22em', textTransform: 'uppercase', marginBottom: '16px' }}>
              {t('massage_title')}
            </div>
            <h2 style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: 'clamp(26px,3.5vw,44px)', lineHeight: 0.98, marginBottom: '16px' }}>
              MASAJ & WELLNESS FİYAT LİSTESİ
            </h2>
            <p style={{ color: '#9fc0cf', fontSize: '15px', lineHeight: 1.7, maxWidth: '680px', marginBottom: '40px' }}>
              Kitesurfun ardından kas yorgunluğunu gidermek, kasılmaları çözmek ve bir sonraki güne hazırlanmak için profesyonel masaj hizmetlerimizden yararlanabilirsiniz. Rezervasyon için kafede veya ofiste bilgi alın.
            </p>
            <div style={{ overflowX: 'auto', borderRadius: '14px', border: '1px solid rgba(255,255,255,.08)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '15px' }}>
                <thead>
                  <tr style={{ background: '#0c3346' }}>
                    <th style={{ textAlign: 'left', padding: '16px 20px', color: '#14b8cf', fontWeight: 800, fontSize: '12px', letterSpacing: '.1em', textTransform: 'uppercase' }}>Masaj Türü</th>
                    <th style={{ textAlign: 'center', padding: '16px 20px', color: '#14b8cf', fontWeight: 800, fontSize: '12px', letterSpacing: '.1em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Süre</th>
                    <th style={{ textAlign: 'right', padding: '16px 20px', color: '#14b8cf', fontWeight: 800, fontSize: '12px', letterSpacing: '.1em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Fiyat</th>
                    <th style={{ textAlign: 'center', padding: '16px 20px', color: '#14b8cf', fontWeight: 800, fontSize: '12px', letterSpacing: '.1em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Süre</th>
                    <th style={{ textAlign: 'right', padding: '16px 20px', color: '#14b8cf', fontWeight: 800, fontSize: '12px', letterSpacing: '.1em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Fiyat</th>
                  </tr>
                </thead>
                <tbody>
                  {MASSAGE.map((row, i) => (
                    <tr
                      key={row.name}
                      style={{ background: i % 2 === 0 ? 'transparent' : 'rgba(12,51,70,.4)', borderBottom: i < MASSAGE.length - 1 ? '1px solid rgba(255,255,255,.06)' : 'none' }}
                    >
                      <td style={{ padding: '16px 20px', color: '#fbf6ec', fontWeight: 700 }}>{row.name}</td>
                      <td style={{ padding: '16px 20px', color: '#9fc0cf', textAlign: 'center' }}>{row.dur1}</td>
                      <td style={{ padding: '16px 20px', color: '#fbf6ec', fontWeight: 800, textAlign: 'right' }}>{row.price1}</td>
                      <td style={{ padding: '16px 20px', color: '#9fc0cf', textAlign: 'center' }}>{row.dur2 ?? '—'}</td>
                      <td style={{ padding: '16px 20px', color: '#fbf6ec', fontWeight: 800, textAlign: 'right' }}>{row.price2 ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Konaklama */}
        <section id="konaklama" style={{ background: '#fbf6ec', padding: 'clamp(56px,7vw,96px) clamp(20px,5vw,72px)', scrollMarginTop: '80px' }}>
          <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
            <div style={{ color: '#14b8cf', fontWeight: 800, fontSize: '13px', letterSpacing: '.22em', textTransform: 'uppercase', marginBottom: '16px' }}>
              08 — Konaklama
            </div>
            <h2 style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: 'clamp(26px,3.5vw,44px)', lineHeight: 0.98, color: '#07283b', marginBottom: '16px' }}>
              NEREDE KALINIR?
            </h2>
            <p style={{ fontSize: '17px', lineHeight: 1.7, color: '#3a5563', maxWidth: '680px', marginBottom: '40px' }}>
              Okulun yanındaki kamp alanında ya da adanın anlaşmalı pansiyon ve otellerinde konaklamak mümkün. Rezervasyonda en uygun seçeneği birlikte belirleriz.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: '20px' }}>
              <div style={{ background: '#fff', border: '1px solid #ece1cc', borderRadius: '18px', padding: '28px' }}>
                <div style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: '20px', color: '#07283b', marginBottom: '10px' }}>Kamp Alanı</div>
                <p style={{ color: '#3a5563', fontSize: '14px', lineHeight: 1.65, marginBottom: '16px' }}>Okulun hemen yanında, koya sıfır. Çadır ve karavan alanı. Sabah kahvaltısı dahil ya da hariç seçenek.</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '14px', color: '#5a7079' }}>Kahvaltılı</span>
                    <span style={{ fontWeight: 800, fontSize: '18px', color: '#ff6a3d' }}>25€/gece</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '14px', color: '#5a7079' }}>Kahvaltısız</span>
                    <span style={{ fontWeight: 800, fontSize: '18px', color: '#ff6a3d' }}>15€/gece</span>
                  </div>
                  <div style={{ marginTop: '8px', padding: '8px 12px', background: 'rgba(20,184,207,.08)', borderRadius: '8px', fontSize: '13px', color: '#14b8cf', fontWeight: 700 }}>
                    Öğrencilik günlerinde %50 indirim
                  </div>
                </div>
              </div>
              <div style={{ background: '#fff', border: '1px solid #ece1cc', borderRadius: '18px', padding: '28px' }}>
                <div style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: '20px', color: '#07283b', marginBottom: '10px' }}>Anlaşmalı Konaklama</div>
                <p style={{ color: '#3a5563', fontSize: '14px', lineHeight: 1.65, marginBottom: '16px' }}>Ada genelinde anlaşmalı pansiyon ve otellerimizden yararlanabilirsiniz. Liste ve fiyatlar için bize ulaşın — sizi en uygun seçeneğe yönlendirelim.</p>
                <p style={{ color: '#8497a1', fontSize: '13px', fontStyle: 'italic' }}>Liste yakında güncelleniyor — şimdilik bize sorun.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section style={{ background: '#062131', color: '#fbf6ec', padding: 'clamp(56px,7vw,96px) clamp(20px,5vw,72px)', textAlign: 'center' }}>
          <div style={{ maxWidth: '720px', margin: '0 auto' }}>
            <h2 style={{ fontFamily: 'Anton, Impact, sans-serif', fontSize: 'clamp(30px,4vw,54px)', lineHeight: 1, marginBottom: '18px' }}>
              İHTİYACIN OLAN HER ŞEY BURADA
            </h2>
            <p style={{ color: '#9fc0cf', fontSize: '17px', lineHeight: 1.6, marginBottom: '32px' }}>
              Kiralama, depolama, masaj ya da safari — hangisini istersen asistanımıza yaz veya bizi ara, hemen ayarlayalım.
            </p>
            <Link
              href="/#iletisim"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', background: '#ff6a3d', color: '#fff', fontWeight: 800, padding: '16px 34px', borderRadius: '12px', textDecoration: 'none', fontSize: '17px', boxShadow: '0 14px 34px -10px rgba(255,106,61,.7)' }}
            >
              {t('cta')} →
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
