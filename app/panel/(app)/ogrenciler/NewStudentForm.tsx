'use client';

import { useState, useRef, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createStudentForInstructor, extractStudentForm } from '../../actions';
import { downscaleImage } from '@/lib/image-downscale';

type Props = {
  isInstructor: boolean;
  instructors: Array<{ id: string; name: string }>;
  selfId: string;
};

// Formun tüm alanları — AI çıkarımı da bu anahtarlarla eşleşir
type Values = {
  name: string; contact: string; email: string; national_id: string;
  birth_date: string; gender: string; weight_kg: string; height_cm: string;
  can_swim: string; occupation: string; address: string; other_sports: string;
  prior_kite_experience: string; level: string; language: string;
  emergency_contact: string; emergency_phone: string; emergency_relation: string;
  assigned_instructor: string; notes: string;
};

const EMPTY: Values = {
  name: '', contact: '', email: '', national_id: '', birth_date: '', gender: '',
  weight_kg: '', height_cm: '', can_swim: '', occupation: '', address: '',
  other_sports: '', prior_kite_experience: '', level: 'beginner', language: '',
  emergency_contact: '', emergency_phone: '', emergency_relation: '',
  assigned_instructor: '', notes: '',
};

export default function NewStudentForm({ isInstructor, instructors, selfId }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  // Varsayılan: öğrenciyi ekleyen kişiye atanır (admin dropdown'da değiştirebilir).
  const initial = (): Values => ({ ...EMPTY, assigned_instructor: isInstructor ? '' : selfId });
  const [values, setValues] = useState<Values>(initial);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState('');
  // Taranan form görseli — kaydederken R2'ye arşivlenir
  const [formImage, setFormImage] = useState<{ base64: string; mediaType: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function set<K extends keyof Values>(key: K, v: string) {
    setValues((prev) => ({ ...prev, [key]: v }));
  }

  function reset() {
    setValues(initial());
    setError('');
    setScanMsg('');
    setFormImage(null);
  }

  async function onPickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // aynı dosyayı tekrar seçebilmek için
    if (!file) return;
    setError('');
    setScanMsg('');
    setScanning(true);
    try {
      const { base64, mediaType } = await downscaleImage(file);
      setFormImage({ base64, mediaType }); // arşiv için sakla (AI başarısız olsa da)
      const res = await extractStudentForm(base64, mediaType);
      if ('error' in res && res.error) {
        setError(`Form okunamadı: ${res.error}`);
        return;
      }
      const f = 'fields' in res ? res.fields : null;
      if (!f) {
        setError('Form okunamadı.');
        return;
      }
      // null olmayan alanları doldur; boolean → select değeri
      setValues((prev) => ({
        ...prev,
        name: f.name ?? prev.name,
        contact: f.contact ?? prev.contact,
        email: f.email ?? prev.email,
        national_id: f.national_id ?? prev.national_id,
        birth_date: f.birth_date ?? prev.birth_date,
        gender: f.gender ?? prev.gender,
        weight_kg: f.weight_kg != null ? String(f.weight_kg) : prev.weight_kg,
        height_cm: f.height_cm != null ? String(f.height_cm) : prev.height_cm,
        can_swim: f.can_swim == null ? prev.can_swim : f.can_swim ? 'yes' : 'no',
        occupation: f.occupation ?? prev.occupation,
        address: f.address ?? prev.address,
        other_sports: f.other_sports ?? prev.other_sports,
        prior_kite_experience: f.prior_kite_experience ?? prev.prior_kite_experience,
        emergency_contact: f.emergency_contact ?? prev.emergency_contact,
        emergency_phone: f.emergency_phone ?? prev.emergency_phone,
        emergency_relation: f.emergency_relation ?? prev.emergency_relation,
        notes: f.notes ?? prev.notes,
      }));
      setScanMsg('Form okundu — bilgileri kontrol edin. Form görseli kayıtla birlikte saklanacak.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setScanning(false);
    }
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const fd = new FormData();
    (Object.keys(values) as (keyof Values)[]).forEach((k) => fd.set(k, values[k]));
    if (isInstructor) fd.set('assigned_instructor', selfId);
    if (formImage) {
      fd.set('form_image_base64', formImage.base64);
      fd.set('form_image_type', formImage.mediaType);
    }
    startTransition(async () => {
      const res = await createStudentForInstructor(fd);
      if (res?.error) {
        setError(res.error);
        return;
      }
      reset();
      setOpen(false);
      router.refresh();
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`bg-[#14b8cf] text-[#062131] font-bold px-5 py-2.5 rounded-lg text-sm hover:bg-[#0fa3b8] ${
          isInstructor ? 'w-full' : ''
        }`}
      >
        + Yeni Öğrenci
      </button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="bg-white rounded-2xl p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-[#07283b]">Yeni Öğrenci</h3>
        <button type="button" onClick={() => { setOpen(false); reset(); }} className="text-xs text-[#8497a1]">İptal</button>
      </div>

      {/* AI: form fotoğrafından doldur */}
      <div className="rounded-xl border border-dashed border-[#14b8cf]/50 bg-[#14b8cf]/5 p-3 flex items-center gap-3">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={onPickImage}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={scanning}
          className="bg-[#07283b] text-white font-semibold px-4 py-2 rounded-lg text-sm hover:bg-[#0b3a55] disabled:opacity-60 whitespace-nowrap"
        >
          {scanning ? 'Okunuyor…' : '📷 Formdan doldur (AI)'}
        </button>
        <p className="text-xs text-[#5b6b75] leading-snug">
          Öğrencinin doldurduğu kayıt formunun fotoğrafını seçin; alanlar otomatik dolar, kaydetmeden önce kontrol edin.
        </p>
      </div>
      {scanMsg && <p className="text-sm text-[#0b6b7a]">{scanMsg}</p>}
      {formImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`data:${formImage.mediaType};base64,${formImage.base64}`}
          alt="Taranan kayıt formu"
          className="max-h-40 rounded-lg border border-[#e4e9ee]"
        />
      )}

      <Section title="Öğrenci Profili">
        <F label="Ad Soyad" value={values.name} onChange={(v) => set('name', v)} required />
        <F label="Telefon" value={values.contact} onChange={(v) => set('contact', v)} />
        <F label="E-posta" type="email" value={values.email} onChange={(v) => set('email', v)} />
        <F label="TC Kimlik / Pasaport" value={values.national_id} onChange={(v) => set('national_id', v)} />
        <F label="Doğum Tarihi" type="date" value={values.birth_date} onChange={(v) => set('birth_date', v)} />
        <Sel label="Cinsiyet" value={values.gender} onChange={(v) => set('gender', v)} options={[
          { value: '', label: 'Belirtilmedi' },
          { value: 'male', label: 'Erkek' },
          { value: 'female', label: 'Kadın' },
          { value: 'other', label: 'Diğer' },
        ]} />
        <F label="Kilo (kg)" type="number" value={values.weight_kg} onChange={(v) => set('weight_kg', v)} />
        <F label="Boy (cm)" type="number" value={values.height_cm} onChange={(v) => set('height_cm', v)} />
        <Sel label="Yüzme biliyor mu?" value={values.can_swim} onChange={(v) => set('can_swim', v)} options={[
          { value: '', label: 'Belirtilmedi' },
          { value: 'yes', label: 'Evet' },
          { value: 'no', label: 'Hayır' },
        ]} />
        <F label="Meslek" value={values.occupation} onChange={(v) => set('occupation', v)} />
        <F label="Adres" value={values.address} onChange={(v) => set('address', v)} />
        <F label="Diğer sporlar" value={values.other_sports} onChange={(v) => set('other_sports', v)} />
        <F label="Önceki kite deneyimi" value={values.prior_kite_experience} onChange={(v) => set('prior_kite_experience', v)} />
        <Sel label="Seviye" value={values.level} onChange={(v) => set('level', v)} options={[
          { value: '', label: 'Seç…' },
          { value: 'beginner', label: 'Başlangıç' },
          { value: 'intermediate', label: 'Orta' },
          { value: 'advanced', label: 'İleri' },
        ]} />
        <Sel label="Dil" value={values.language} onChange={(v) => set('language', v)} options={[
          { value: '', label: 'Seç…' },
          { value: 'tr', label: 'Türkçe' },
          { value: 'en', label: 'İngilizce' },
          { value: 'bg', label: 'Bulgarca' },
          { value: 'ro', label: 'Romence' },
        ]} />
        {!isInstructor && (
          <Sel label="Atanan Hoca" value={values.assigned_instructor} onChange={(v) => set('assigned_instructor', v)} options={[
            { value: '', label: 'Yok' },
            ...instructors.map((i) => ({ value: i.id, label: i.name })),
          ]} />
        )}
      </Section>

      <Section title="Acil Durum İletişimi">
        <F label="Ad Soyad" value={values.emergency_contact} onChange={(v) => set('emergency_contact', v)} />
        <F label="Telefon" value={values.emergency_phone} onChange={(v) => set('emergency_phone', v)} />
        <F label="Yakınlığı" value={values.emergency_relation} onChange={(v) => set('emergency_relation', v)} />
      </Section>

      <div>
        <label className="block text-xs text-[#8497a1] mb-1">Notlar (program / ödeme özeti)</label>
        <textarea
          value={values.notes}
          onChange={(e) => set('notes', e.target.value)}
          rows={3}
          className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm bg-white resize-none"
        />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={pending || scanning}
        className="bg-[#14b8cf] text-[#062131] font-bold px-5 py-2 rounded-lg text-sm hover:bg-[#0fa3b8] disabled:opacity-60"
      >
        {pending ? 'Kaydediliyor…' : 'Kaydet'}
      </button>
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold text-[#07283b] uppercase tracking-wide mb-2">{title}</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{children}</div>
    </div>
  );
}

function F({ label, value, onChange, type = 'text', required }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; required?: boolean;
}) {
  return (
    <div>
      <label className="block text-xs text-[#8497a1] mb-1">{label}</label>
      <input
        type={type}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm bg-white"
      />
    </div>
  );
}

function Sel({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: Array<{ value: string; label: string }>;
}) {
  return (
    <div>
      <label className="block text-xs text-[#8497a1] mb-1">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm bg-white"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}
