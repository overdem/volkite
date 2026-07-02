import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });
const BLOG_MODEL = process.env.BLOG_MODEL ?? process.env.AGENT_MODEL ?? 'claude-sonnet-4-6';

export type Loc = { tr: string; en: string; bg: string; ro: string };

// TR aşaması (tek dil)
export type TrBlock =
  | { type: 'h2' | 'p' | 'quote'; text: string }
  | { type: 'img'; index: number; caption: string };
export interface TrDoc {
  slug: string;
  title: string;
  excerpt: string;
  blocks: TrBlock[];
  instagram: { caption: string; hashtags: string[]; mentions: string[] };
}

// Nihai (çok dilli) yapı
export type Block =
  | { type: 'h2' | 'p' | 'quote'; text: Loc }
  | { type: 'img'; index: number; caption: Loc };
export interface BlogContent {
  slug: string;
  title: Loc;
  excerpt: Loc;
  blocks: Block[];
  instagram: { caption: { tr: string; en: string }; hashtags: string[]; mentions: string[] };
}

function extractJson<T>(res: Anthropic.Message, prefill: string): T {
  const text = res.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('');
  const raw = (prefill + text).trim().replace(/^```json\s*/i, '').replace(/```$/i, '');
  const s = raw.indexOf('{');
  const e = raw.lastIndexOf('}');
  return JSON.parse(raw.slice(s, e + 1)) as T;
}

const TR_SYSTEM = `Sen Volkite'in (Gökçeada'da 25 yıllık kitesurf okulu; Kefaloz Koyu, poyraz rüzgârı, TYF belgeli eğitmenler, Cafe On Shore) içerik editörüsün.
Görevin: adminin verdiği HAM Türkçe notları ve yüklediği görselleri, akıcı ve sıcak bir TÜRKÇE blog yazısına dönüştürmek.
Kurallar:
- SADECE Türkçe yaz (çeviri sonra yapılacak).
- Görseller "index" (1'den başlar) ile metnin uygun yerlerine "img" blokları olarak yerleştirilir. Tüm görselleri kullan, mantıklı dağıt.
- Bloklar: h2 (ara başlık), p (paragraf), quote (vurgulu alıntı), img (görsel). 4-8 metin bloğu + görseller ideal.
- Markdown/HTML KULLANMA; düz metin. Emojisiz, profesyonel ama samimi.
- slug: Türkçe başlıktan üretilmiş, küçük harf, tireli, ascii.
- instagram: kısa çekici Türkçe gönderi metni (caption), 12-20 alakalı hashtag (# ile), etiketlenecek hesaplar (mentions, @ ile — en az @volkite).
- SADECE geçerli JSON döndür. Şema:
{"slug":"...","title":"...","excerpt":"...","blocks":[{"type":"h2|p|quote","text":"..."}|{"type":"img","index":1,"caption":"..."}],"instagram":{"caption":"...","hashtags":["#..."],"mentions":["@volkite"]}}`;

export async function generateBlogTR(input: {
  draftNotes: string;
  media: { index: number; type: string }[];
}): Promise<{ ok: true; data: TrDoc } | { ok: false; error: string }> {
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: 'ANTHROPIC_API_KEY yok' };
  const mediaList = input.media.length
    ? input.media.map((m) => `- Görsel ${m.index} (${m.type})`).join('\n')
    : '(görsel yok)';
  const userMsg = `ADMIN NOTLARI (ham, Türkçe):\n${input.draftNotes}\n\nGÖRSELLER (index sırasıyla):\n${mediaList}\n\nBu notlardan şemaya uygun TÜRKÇE blog JSON'unu üret.`;
  try {
    const res = await anthropic.messages.create({
      model: BLOG_MODEL,
      max_tokens: 5000,
      system: TR_SYSTEM,
      messages: [
        { role: 'user', content: userMsg },
        { role: 'assistant', content: '{' },
      ],
    });
    const data = extractJson<TrDoc>(res, '{');
    if (!data.title || !Array.isArray(data.blocks)) return { ok: false, error: 'AI yanıtı eksik' };
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

const TRANSLATE_SYSTEM = `Sen profesyonel bir çevirmensin. Sana Türkçe bir blog yazısının JSON'u verilecek.
Görev: her metin alanını İngilizce (en), Bulgarca (bg) ve Romence (ro) dillerine DOĞAL biçimde çevir; Türkçe (tr) aynen korunur.
- Yapıyı, blok sırasını, "type" ve "index" değerlerini AYNEN koru; sadece string metinleri {tr,en,bg,ro} nesnesine dönüştür.
- instagram.caption'ı {tr,en} olarak ver; hashtags ve mentions aynen kalsın.
- slug aynen kalsın.
- SADECE geçerli JSON döndür. Şema:
{"slug":"...","title":{"tr","en","bg","ro"},"excerpt":{"tr","en","bg","ro"},"blocks":[{"type":"h2|p|quote","text":{"tr","en","bg","ro"}}|{"type":"img","index":1,"caption":{"tr","en","bg","ro"}}],"instagram":{"caption":{"tr","en"},"hashtags":[...],"mentions":[...]}}`;

export async function translateBlog(tr: TrDoc): Promise<{ ok: true; data: BlogContent } | { ok: false; error: string }> {
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: 'ANTHROPIC_API_KEY yok' };
  try {
    const res = await anthropic.messages.create({
      model: BLOG_MODEL,
      max_tokens: 8000,
      system: TRANSLATE_SYSTEM,
      messages: [
        { role: 'user', content: `Çevrilecek Türkçe blog JSON:\n${JSON.stringify(tr)}` },
        { role: 'assistant', content: '{' },
      ],
    });
    const data = extractJson<BlogContent>(res, '{');
    if (!data.title?.tr) return { ok: false, error: 'Çeviri yanıtı eksik' };
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
