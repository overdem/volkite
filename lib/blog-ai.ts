import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });
const BLOG_MODEL = process.env.BLOG_MODEL ?? process.env.AGENT_MODEL ?? 'claude-sonnet-4-6';

export type Loc = { tr: string; en: string; bg: string; ro: string };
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

const SYSTEM = `Sen Volkite'in (Gökçeada'da 25 yıllık kitesurf okulu; Kefaloz Koyu, poyraz rüzgârı, TYF belgeli eğitmenler, Cafe On Shore) içerik editörüsün.
Görevin: adminin verdiği HAM Türkçe notları ve yüklediği görselleri alıp, akıcı ve sıcak bir blog yazısına dönüştürmek.
Kurallar:
- Yazı 4 dilde üretilecek: tr (asıl), en, bg (Bulgarca), ro (Romence). Aynı içeriğin doğal çevirisi.
- Görseller "index" (1'den başlar) ile metnin uygun yerlerine "img" blokları olarak yerleştirilir. Tüm görselleri kullan, mantıklı dağıt (başa çok, sona bir kapanış görseli gibi).
- Bloklar: h2 (ara başlık), p (paragraf), quote (vurgulu alıntı), img (görsel). 4-8 metin bloğu + görseller ideal.
- Markdown/HTML KULLANMA; düz metin. Emojisiz, profesyonel ama samimi.
- slug: Türkçe başlıktan üretilmiş, küçük harf, tireli, ascii (ör. "gokceada-kitesurf-rehberi").
- instagram: kısa, çekici bir Instagram gönderi metni (caption.tr ve caption.en), 12-20 alakalı hashtag (# ile), ve etiketlenecek hesaplar (mentions, @ ile — en az @volkite).
- SADECE geçerli JSON döndür, başka hiçbir şey yazma. Şema:
{"slug":"...","title":{"tr","en","bg","ro"},"excerpt":{"tr","en","bg","ro"},"blocks":[{"type":"h2|p|quote","text":{"tr","en","bg","ro"}} | {"type":"img","index":1,"caption":{"tr","en","bg","ro"}}],"instagram":{"caption":{"tr","en"},"hashtags":["#..."],"mentions":["@volkite"]}}`;

export async function generateBlogContent(input: {
  draftNotes: string;
  media: { index: number; type: string }[];
}): Promise<{ ok: true; data: BlogContent } | { ok: false; error: string }> {
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, error: 'ANTHROPIC_API_KEY yok' };
  const mediaList = input.media.length
    ? input.media.map((m) => `- Görsel ${m.index} (${m.type})`).join('\n')
    : '(görsel yok)';
  const userMsg = `ADMIN NOTLARI (Türkçe, ham):\n${input.draftNotes}\n\nYÜKLENEN GÖRSELLER (index sırasıyla):\n${mediaList}\n\nBu notlardan yukarıdaki şemaya uygun blog JSON'unu üret.`;

  try {
    const res = await anthropic.messages.create({
      model: BLOG_MODEL,
      max_tokens: 8000,
      system: SYSTEM,
      messages: [
        { role: 'user', content: userMsg },
        { role: 'assistant', content: '{' }, // JSON'a zorla
      ],
    });
    const text = res.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');
    const raw = ('{' + text).trim().replace(/^```json\s*/i, '').replace(/```$/i, '');
    const jsonStart = raw.indexOf('{');
    const jsonEnd = raw.lastIndexOf('}');
    const parsed = JSON.parse(raw.slice(jsonStart, jsonEnd + 1)) as BlogContent;
    if (!parsed.title || !parsed.blocks) return { ok: false, error: 'AI yanıtı eksik' };
    return { ok: true, data: parsed };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
