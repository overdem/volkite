import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });
// Vision + el yazısı için: OCR_MODEL > BLOG_MODEL > AGENT_MODEL > sonnet
const OCR_MODEL =
  process.env.OCR_MODEL ?? process.env.BLOG_MODEL ?? process.env.AGENT_MODEL ?? 'claude-sonnet-4-6';

// AI'ın form fotoğrafından çıkardığı alanlar. Hepsi opsiyonel — okunamayanlar null.
export interface StudentFormFields {
  name: string | null;              // Adı + Soyadı birleşik
  email: string | null;
  contact: string | null;           // Telefon (uluslararası biçim korunur)
  national_id: string | null;       // TC Kimlik No / pasaport
  address: string | null;           // Adres
  birth_date: string | null;        // YYYY-MM-DD
  occupation: string | null;        // Meslek
  can_swim: boolean | null;         // Yüzme biliyor mu?
  weight_kg: number | null;         // Kilo
  height_cm: number | null;         // Boy
  gender: 'male' | 'female' | 'other' | null;
  prior_kite_experience: string | null; // Daha önce kiteboard eğitimi (nerede) — yoksa null
  other_sports: string | null;      // İlgilendiği diğer sporlar
  emergency_contact: string | null; // Acil durum ad soyad
  emergency_phone: string | null;   // Acil durum telefon
  emergency_relation: string | null;// Yakınlığı
  notes: string | null;             // EĞİTİMLER + ÖDEME bölümlerinin okunur özeti
}

const ALLOWED_IMAGE = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
type AllowedImage = (typeof ALLOWED_IMAGE)[number];

function isAllowedImage(m: string): m is AllowedImage {
  return (ALLOWED_IMAGE as readonly string[]).includes(m);
}

const SYSTEM = `Sen Volkite Kiteboard School'un kayıt asistanısın. Sana el yazısıyla doldurulmuş, TÜRKÇE bir kağıt öğrenci kayıt formunun fotoğrafı verilecek. Görevin: formdaki alanları okuyup TAM olarak aşağıdaki JSON şemasına dönüştürmek.

Form bölümleri: ÖĞRENCİ PROFİLİ (Adı, Soyadı, E-mail, Telefon, TC Kimlik No, Adres, Doğum Tarihi, Meslek, Yüzme biliyor musunuz?, Kilo, Boy, Daha önce Kiteboard eğitimi aldınız mı? + nerede, İlgilendiğiniz diğer sporlar), ACİL DURUM İLETİŞİM BİLGİSİ (Adı, Soyadı, Telefon, Yakınlığı), EĞİTİMLER (Keşif/Başlangıç/İleri/Coaching programları; Özel/Grup; saat), ÖDEME (Toplam/Ödenen/Kalan Bedel, tarih, açıklama).

Kurallar:
- SADECE geçerli JSON döndür, başka metin yazma.
- Okunamayan / boş bırakılmış alan = null. Uydurma YAPMA.
- name = Adı + Soyadı birleşik (ör. "Serena Özüren").
- contact ve emergency_phone: rakam/+/boşlukları olduğu gibi koru.
- birth_date: her zaman YYYY-MM-DD (ör. 06/08/2006 → "2006-08-06"). Belirsizse gün/ay Türkiye biçimi (gün önce) varsay.
- can_swim: "Evet" işaretliyse true, "Hayır" ise false, işaretsizse null.
- weight_kg, height_cm: yalnız sayı (kg / cm).
- gender: formda cinsiyet alanı yok; addan güvenle çıkaramıyorsan null bırak.
- prior_kite_experience: "Daha önce kiteboard eğitimi" işaretli/yazılıysa yeri/notu yaz (ör. "Akyaka"), aksi halde null.
- emergency_contact = acil durum Adı + Soyadı birleşik.
- notes: EĞİTİMLER (seçilen program, özel/grup, saat) ve ÖDEME (toplam/ödenen/kalan, tarih, açıklama) bölümlerinde YAZAN bilgileri kısa, okunur Türkçe bir özet olarak topla (ör. "Program: Keşif (4s) — Özel. Ödeme: —"). Bu bölümler tamamen boşsa null.

Şema (tüm alanlar zorunlu, değer yoksa null):
{"name":null,"email":null,"contact":null,"national_id":null,"address":null,"birth_date":null,"occupation":null,"can_swim":null,"weight_kg":null,"height_cm":null,"gender":null,"prior_kite_experience":null,"other_sports":null,"emergency_contact":null,"emergency_phone":null,"emergency_relation":null,"notes":null}`;

function extractJson(res: Anthropic.Message): StudentFormFields {
  const text = res.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('');
  const s = text.indexOf('{');
  const e = text.lastIndexOf('}');
  if (s < 0 || e < 0) throw new Error('Yanıtta JSON bulunamadı');
  return JSON.parse(text.slice(s, e + 1)) as StudentFormFields;
}

/**
 * Form fotoğrafını (base64) alıp öğrenci alanlarını çıkarır.
 * @param base64 saf base64 (data URL öneki OLMADAN)
 * @param mediaType image/jpeg | image/png | image/webp | image/gif
 */
export async function extractStudentForm(
  base64: string,
  mediaType: string,
): Promise<{ ok: true; data: StudentFormFields } | { ok: false; error: string }> {
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: 'ANTHROPIC_API_KEY tanımlı değil' };
  if (!isAllowedImage(mediaType)) return { ok: false, error: 'Desteklenmeyen görsel biçimi' };
  try {
    const res = await anthropic.messages.create({
      model: OCR_MODEL,
      max_tokens: 1500,
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } },
            { type: 'text', text: 'Bu kayıt formundaki bilgileri şemaya uygun JSON olarak çıkar.' },
          ],
        },
      ],
    });
    const data = extractJson(res);
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}
