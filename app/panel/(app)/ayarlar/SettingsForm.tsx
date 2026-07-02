'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  updateSiteSettings, updateWindBand,
  createCatalogItem, updateCatalogItem, deleteCatalogItem,
} from '../../actions';

type Settings = Record<string, unknown>;
type WindBand = { level: string; min_kn: number; max_kn: number; max_gust_kn: number; ideal_kn: number; note_tr: string | null };
type CatalogItem = { id: string; kind: string; name: string; price_eur: number; unit: string | null; active: boolean; sort: number | null };

const KIND_LABEL: Record<string, string> = {
  package: 'Paket', camp: 'Kamp', rental: 'Kiralama', lesson: 'Ders', other: 'Diğer',
};

export default function SettingsForm({ settings, bands, catalog }: { settings: Settings | null; bands: WindBand[]; catalog: CatalogItem[] }) {
  return (
    <div className="space-y-6">
      <SiteSettingsSection settings={settings} />
      <CatalogSection catalog={catalog} />
      <WindBandsSection bands={bands} />
    </div>
  );
}

function CatalogSection({ catalog }: { catalog: CatalogItem[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [kind, setKind] = useState('package');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState('');

  function add() {
    if (!name.trim()) return;
    startTransition(async () => {
      await createCatalogItem({
        kind,
        name: name.trim(),
        price_eur: Number(price) || 0,
        unit: unit.trim() || null,
        sort: (catalog.length + 1),
      });
      setName(''); setPrice(''); setUnit('');
      router.refresh();
    });
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm p-6">
      <h2 className="font-semibold text-[#07283b] mb-1">Hizmet Kataloğu</h2>
      <p className="text-xs text-[#8497a1] mb-4">Öğrenciye eklenecek hizmetler (paket, kamp, kiralama, ders…) ve fiyatları.</p>

      <div className="space-y-2 mb-4">
        {catalog.map((c) => (
          <CatalogRow key={c.id} item={c} />
        ))}
        {catalog.length === 0 && <p className="text-sm text-[#8497a1]">Henüz hizmet yok.</p>}
      </div>

      <div className="border-t border-[#e4e9ee] pt-4 grid grid-cols-2 md:grid-cols-5 gap-2 items-end">
        <div>
          <label className="block text-xs text-[#8497a1] mb-1">Tür</label>
          <select value={kind} onChange={(e) => setKind(e.target.value)} className="w-full border border-[#e4e9ee] rounded-lg px-2 py-1.5 text-sm bg-white">
            {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="col-span-2 md:col-span-2">
          <label className="block text-xs text-[#8497a1] mb-1">Ad</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="w-full border border-[#e4e9ee] rounded-lg px-2 py-1.5 text-sm" />
        </div>
        <div>
          <label className="block text-xs text-[#8497a1] mb-1">Fiyat (€)</label>
          <input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full border border-[#e4e9ee] rounded-lg px-2 py-1.5 text-sm" />
        </div>
        <div>
          <label className="block text-xs text-[#8497a1] mb-1">Birim</label>
          <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="gün/saat…" className="w-full border border-[#e4e9ee] rounded-lg px-2 py-1.5 text-sm" />
        </div>
        <button type="button" onClick={add} disabled={pending || !name.trim()} className="col-span-2 md:col-span-5 mt-1 px-4 py-2 bg-[#14b8cf] text-[#062131] font-semibold rounded-lg text-sm disabled:opacity-60">
          {pending ? '…' : '+ Hizmet Ekle'}
        </button>
      </div>
    </div>
  );
}

function CatalogRow({ item }: { item: CatalogItem }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [price, setPrice] = useState(String(item.price_eur));
  const [saved, setSaved] = useState(false);

  function savePrice() {
    startTransition(async () => {
      await updateCatalogItem(item.id, { price_eur: Number(price) || 0 });
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
      router.refresh();
    });
  }
  function toggleActive() {
    startTransition(async () => { await updateCatalogItem(item.id, { active: !item.active }); router.refresh(); });
  }
  function remove() {
    if (!confirm('Bu hizmeti katalogdan sil?')) return;
    startTransition(async () => { await deleteCatalogItem(item.id); router.refresh(); });
  }

  return (
    <div className={`flex items-center gap-2 border border-[#e4e9ee] rounded-xl px-3 py-2 ${item.active ? '' : 'opacity-50'}`}>
      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#eef1f4] text-[#3a5563] shrink-0">
        {KIND_LABEL[item.kind] ?? item.kind}
      </span>
      <span className="text-sm text-[#07283b] font-medium flex-1 min-w-0 truncate">{item.name}</span>
      <input
        type="number"
        step="0.01"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
        className="w-20 border border-[#e4e9ee] rounded-lg px-2 py-1 text-sm text-right"
      />
      <span className="text-xs text-[#8497a1] w-10 shrink-0">{item.unit ? `/${item.unit}` : '€'}</span>
      <button type="button" onClick={savePrice} disabled={pending} className="text-xs px-2 py-1 bg-[#eef1f4] rounded-lg text-[#07283b] shrink-0">{saved ? '✓' : 'Kaydet'}</button>
      <button type="button" onClick={toggleActive} disabled={pending} className="text-xs text-[#8497a1] shrink-0">{item.active ? 'Gizle' : 'Aç'}</button>
      <button type="button" onClick={remove} disabled={pending} className="text-xs text-red-600 shrink-0">Sil</button>
    </div>
  );
}

function SiteSettingsSection({ settings }: { settings: Settings | null }) {
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data: Record<string, unknown> = {};
    fd.forEach((v, k) => { data[k] = v !== '' ? v : null; });
    if (data['daily_slots']) data['daily_slots'] = Number(data['daily_slots']);
    if (data['windy_days']) data['windy_days'] = Number(data['windy_days']);
    startTransition(async () => {
      await updateSiteSettings(data);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    });
  }

  const fields: [string, string, string][] = [
    ['phone', 'Telefon / WhatsApp', 'text'],
    ['email', 'E-posta', 'email'],
    ['season_tr', 'Sezon (TR)', 'text'],
    ['season_en', 'Sezon (EN)', 'text'],
    ['windy_days', 'Rüzgârlı Gün / Yıl', 'number'],
    ['daily_slots', 'Günlük Slot Kapasitesi', 'number'],
  ];

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm p-6">
      <h2 className="font-semibold text-[#07283b] mb-4">Site Ayarları</h2>
      <div className="grid grid-cols-2 gap-4">
        {fields.map(([name, label, type]) => (
          <div key={name}>
            <label className="block text-xs text-[#8497a1] mb-1">{label}</label>
            <input
              name={name}
              type={type}
              defaultValue={settings?.[name] as string ?? ''}
              className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#14b8cf]"
            />
          </div>
        ))}
      </div>
      <button
        type="submit"
        disabled={pending}
        className="mt-4 px-6 py-2 bg-[#14b8cf] text-[#062131] font-semibold rounded-lg text-sm hover:bg-[#0fa3b8] disabled:opacity-60 transition-colors"
      >
        {saved ? '✓ Kaydedildi' : pending ? 'Kaydediliyor…' : 'Kaydet'}
      </button>
    </form>
  );
}

const LEVEL_TR: Record<string, string> = {
  beginner: 'Başlangıç',
  intermediate: 'Orta',
  advanced: 'İleri',
};

function WindBandsSection({ bands }: { bands: WindBand[] }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm p-6">
      <h2 className="font-semibold text-[#07283b] mb-1">Rüzgâr Bantları</h2>
      <p className="text-xs text-[#8497a1] mb-4">Seviyeye göre rüzgâr eşikleri (knot). Bu değerlere göre ajan gün önerir.</p>
      <div className="space-y-4">
        {bands.map((b) => (
          <WindBandRow key={b.level} band={b} />
        ))}
      </div>
    </div>
  );
}

function WindBandRow({ band }: { band: WindBand }) {
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data: Record<string, unknown> = {};
    fd.forEach((v, k) => { data[k] = k === 'note_tr' ? v : Number(v); });
    startTransition(async () => {
      await updateWindBand(band.level, data);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="border border-[#e4e9ee] rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="font-medium text-sm text-[#07283b]">{LEVEL_TR[band.level] ?? band.level}</span>
        <button
          type="submit"
          disabled={pending}
          className="text-xs px-3 py-1 bg-[#eef1f4] text-[#07283b] rounded-lg hover:bg-[#e4e9ee] disabled:opacity-60 transition-colors"
        >
          {saved ? '✓' : pending ? '…' : 'Kaydet'}
        </button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {([['min_kn', 'Min (kn)'], ['max_kn', 'Max (kn)'], ['max_gust_kn', 'Max Hamle (kn)'], ['ideal_kn', 'İdeal (kn)']] as [string, string][]).map(([name, label]) => (
          <div key={name}>
            <label className="block text-xs text-[#8497a1] mb-1">{label}</label>
            <input
              name={name}
              type="number"
              step="0.5"
              defaultValue={band[name as keyof WindBand] as number}
              className="w-full border border-[#e4e9ee] rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:border-[#14b8cf]"
            />
          </div>
        ))}
      </div>
    </form>
  );
}
