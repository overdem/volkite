'use client';

import { useState, useRef, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  updateStudent, updateLesson, toggleMediaDownloadable,
  completeSession, cancelSession,
  addStudentService, deleteStudentService, addServicePayment, deletePayment, updatePayment,
  updateStudentServiceCommission, uploadStudentForm,
} from '../../../actions';
import { serviceCommission } from '@/lib/commission';
import { downscaleImage } from '@/lib/image-downscale';

type Student = Record<string, unknown>;
type Lesson = { id: string; lesson_no: number; title: string | null; status: string; hours: number | null; wind_kn: number | null; instructor_notes: string | null; completed_at: string | null };
type CatalogItem = { id: string; kind: string; name: string; price_eur: number; unit: string | null };
type ServicePayment = { id: string; amount_eur: number | null; method: string | null; paid_at: string | null; notes: string | null };
type Service = { id: string; kind: string; name: string; qty: number | null; unit_price_eur: number | null; total_eur: number | null; notes: string | null; payments: ServicePayment[]; instructor_id: string | null; commission_pct: number | null };
type Media = { id: string; type: string | null; r2_key: string; thumb_key: string | null; preview_key: string | null; downloadable: boolean; created_at: string };
type SessionItem = { id: string; scheduled_at: string; duration_hours: number | null; status: string; completed_at: string | null; wind_kn: number | null; note: string | null; lesson_progress_id: string | null };
type Instructor = { id: string; name: string | null; commission_pct: number | null };

interface Props {
  studentId: string;
  isAdmin: boolean;
  data: { student: Student; lessons: Lesson[]; services: Service[]; catalog: CatalogItem[]; media: Media[]; sessions: SessionItem[]; instructors: Instructor[] };
}

const TABS = ['Profil', 'Planlanmış', 'Dersler', 'Hizmetler', 'Medya'];

const KIND_LABEL: Record<string, string> = {
  package: 'Paket', camp: 'Kamp', rental: 'Kiralama', lesson: 'Ders', other: 'Diğer',
};
const KIND_COLOR: Record<string, string> = {
  package: 'bg-[#14b8cf]/15 text-[#0b6b7a]',
  camp:    'bg-orange-100 text-orange-700',
  rental:  'bg-purple-100 text-purple-700',
  lesson:  'bg-green-100 text-green-700',
  other:   'bg-gray-100 text-gray-600',
};

export default function StudentTabs({ studentId, isAdmin, data }: Props) {
  const [tab, setTab] = useState(0);

  return (
    <div>
      <div className="flex gap-1 mb-6 bg-white rounded-xl p-1 shadow-sm overflow-x-auto">
        {TABS.map((t, i) => (
          <button
            key={t}
            onClick={() => setTab(i)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              tab === i ? 'bg-[#14b8cf] text-[#062131]' : 'text-[#8497a1] hover:text-[#07283b]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 0 && <ProfileTab student={data.student} studentId={studentId} />}
      {tab === 1 && <SessionsTab sessions={data.sessions} lessons={data.lessons} />}
      {tab === 2 && <LessonsTab lessons={data.lessons} />}
      {tab === 3 && (
        <ServicesTab
          services={data.services}
          catalog={data.catalog}
          studentId={studentId}
          instructors={data.instructors}
          defaultInstructorId={(data.student.assigned_instructor as string | null) ?? ''}
          isAdmin={isAdmin}
        />
      )}
      {tab === 4 && <MediaTab media={data.media} studentId={studentId} />}
    </div>
  );
}

// ─── Sessions ────────────────────────────────────────────────────────────────

function SessionsTab({ sessions, lessons }: { sessions: SessionItem[]; lessons: Lesson[] }) {
  const planned = sessions.filter((s) => s.status === 'planned');
  const done = sessions.filter((s) => s.status === 'done');
  const cancelled = sessions.filter((s) => s.status === 'cancelled');

  return (
    <div className="space-y-6">
      <section>
        <h3 className="text-sm font-bold text-[#3a5563] uppercase tracking-wider mb-3">
          Planlanmış ({planned.length})
        </h3>
        {planned.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 text-center text-sm text-[#8497a1] shadow-sm">
            Henüz planlanmış ders yok. <Link href="/panel/takvim" className="text-[#14b8cf] font-bold">Takvim’den planla →</Link>
          </div>
        ) : (
          <div className="space-y-2">
            {planned.map((s) => (
              <SessionCard key={s.id} session={s} lessons={lessons} editable />
            ))}
          </div>
        )}
      </section>

      {done.length > 0 && (
        <section>
          <h3 className="text-sm font-bold text-[#3a5563] uppercase tracking-wider mb-3">Yapılan ({done.length})</h3>
          <div className="space-y-2">
            {done.map((s) => (
              <SessionCard key={s.id} session={s} lessons={lessons} editable={false} />
            ))}
          </div>
        </section>
      )}

      {cancelled.length > 0 && (
        <section>
          <h3 className="text-sm font-bold text-[#8497a1] uppercase tracking-wider mb-3">İptal ({cancelled.length})</h3>
          <div className="space-y-2 opacity-60">
            {cancelled.map((s) => (
              <SessionCard key={s.id} session={s} lessons={lessons} editable={false} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function SessionCard({ session, lessons, editable }: { session: SessionItem; lessons: Lesson[]; editable: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [lessonId, setLessonId] = useState<string>(lessons.find((l) => l.status === 'pending')?.id ?? '');
  const [windKn, setWindKn] = useState('');
  const [note, setNote] = useState('');

  const dt = new Date(session.scheduled_at);
  const dateLabel = dt.toLocaleDateString('tr-TR', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'Europe/Istanbul' });
  const timeLabel = dt.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
  const completedLabel = session.completed_at
    ? new Date(session.completed_at).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' })
    : null;

  function complete() {
    startTransition(async () => {
      await completeSession({
        sessionId: session.id,
        lessonProgressId: lessonId || undefined,
        windKn: windKn ? Number(windKn) : undefined,
        note: note || undefined,
      });
      setOpen(false);
      router.refresh();
    });
  }

  function cancel() {
    if (!confirm('Bu planlama iptal edilsin mi?')) return;
    startTransition(async () => {
      await cancelSession(session.id);
      router.refresh();
    });
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm p-4 border-l-4 border-[#14b8cf]/40">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="text-sm font-bold text-[#07283b]">{dateLabel} · {timeLabel}</div>
          <div className="text-xs text-[#8497a1] mt-0.5">
            {session.duration_hours}h
            {session.wind_kn != null && ` · ${session.wind_kn}kn`}
            {completedLabel && session.status === 'done' && ` · Yapıldı ${completedLabel}`}
          </div>
          {session.note && (
            <div className="text-xs text-[#3a5563] mt-2 bg-[#eef1f4] rounded-lg px-2 py-1">{session.note}</div>
          )}
        </div>
        {editable && (
          <div className="flex flex-col gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setOpen(!open)}
              disabled={pending}
              className="bg-[#14b8cf] text-[#062131] text-xs font-bold px-3 py-1 rounded-lg"
            >
              Tamamla
            </button>
            <button
              type="button"
              onClick={cancel}
              disabled={pending}
              className="text-xs text-red-600 hover:text-red-800"
            >
              İptal
            </button>
          </div>
        )}
      </div>
      {open && (
        <div className="mt-3 pt-3 border-t border-[#e4e9ee] space-y-2">
          <div>
            <label className="block text-xs text-[#8497a1] mb-1">Hangi müfredat dersi?</label>
            <select
              value={lessonId}
              onChange={(e) => setLessonId(e.target.value)}
              className="w-full border border-[#e4e9ee] rounded-lg px-3 py-1.5 text-sm"
            >
              <option value="">Bağlama (sadece session tamamla)</option>
              {lessons.filter((l) => l.status === 'pending').map((l) => (
                <option key={l.id} value={l.id}>{l.lesson_no}. {l.title}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="0.5"
              placeholder="Rüzgâr (kn)"
              value={windKn}
              onChange={(e) => setWindKn(e.target.value)}
              className="border border-[#e4e9ee] rounded-lg px-3 py-1.5 text-sm"
            />
            <input
              type="text"
              placeholder="Not"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="border border-[#e4e9ee] rounded-lg px-3 py-1.5 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={complete}
            disabled={pending}
            className="bg-[#14b8cf] text-[#062131] font-bold px-4 py-1.5 rounded-lg text-sm w-full disabled:opacity-60"
          >
            {pending ? 'Kaydediliyor…' : 'Tamamla & Müfredatı Güncelle'}
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Profil ──────────────────────────────────────────────────────────────────

function ProfileTab({ student, studentId }: { student: Student; studentId: string }) {
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data: Record<string, unknown> = {};
    fd.forEach((v, k) => { if (v !== '') data[k] = v; });
    startTransition(async () => {
      await updateStudent(studentId, data);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    });
  }

  const fields: [string, string, string][] = [
    ['name', 'Ad Soyad', 'text'],
    ['contact', 'Telefon/WA', 'text'],
    ['email', 'E-posta', 'email'],
    ['national_id', 'TC Kimlik / Pasaport', 'text'],
    ['nationality', 'Uyruk', 'text'],
    ['birth_date', 'Doğum Tarihi', 'date'],
    ['weight_kg', 'Kilo (kg)', 'number'],
    ['height_cm', 'Boy (cm)', 'number'],
    ['occupation', 'Meslek', 'text'],
    ['address', 'Adres', 'text'],
    ['other_sports', 'Diğer sporlar', 'text'],
    ['prior_kite_experience', 'Önceki kite deneyimi', 'text'],
    ['emergency_contact', 'Acil İletişim (ad)', 'text'],
    ['emergency_phone', 'Acil İletişim (tel)', 'text'],
    ['emergency_relation', 'Acil İletişim (yakınlık)', 'text'],
  ];

  return (
    <div className="space-y-6">
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm p-6 max-w-lg space-y-4">
      {fields.map(([name, label, type]) => (
        <div key={name}>
          <label className="block text-xs text-[#8497a1] mb-1">{label}</label>
          <input
            name={name}
            type={type}
            defaultValue={student[name] as string ?? ''}
            className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#14b8cf]"
          />
        </div>
      ))}
      <div>
        <label className="block text-xs text-[#8497a1] mb-1">Cinsiyet</label>
        <select
          name="gender"
          defaultValue={student['gender'] as string ?? ''}
          className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#14b8cf]"
        >
          <option value="">Belirtilmedi</option>
          <option value="male">Erkek</option>
          <option value="female">Kadın</option>
          <option value="other">Diğer</option>
        </select>
      </div>
      <div>
        <label className="block text-xs text-[#8497a1] mb-1">Yüzme biliyor mu?</label>
        <select
          name="can_swim"
          defaultValue={student['can_swim'] == null ? '' : student['can_swim'] ? 'true' : 'false'}
          className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#14b8cf]"
        >
          <option value="">Belirtilmedi</option>
          <option value="true">Evet</option>
          <option value="false">Hayır</option>
        </select>
      </div>
      <div>
        <label className="block text-xs text-[#8497a1] mb-1">Seviye</label>
        <select
          name="level"
          defaultValue={student['level'] as string ?? 'beginner'}
          className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#14b8cf]"
        >
          <option value="beginner">Başlangıç</option>
          <option value="intermediate">Orta</option>
          <option value="advanced">İleri</option>
        </select>
      </div>
      <div>
        <label className="block text-xs text-[#8497a1] mb-1">Durum</label>
        <select
          name="status"
          defaultValue={student['status'] as string ?? 'active'}
          className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#14b8cf]"
        >
          <option value="prospect">Aday</option>
          <option value="active">Aktif</option>
          <option value="completed">Tamamladı</option>
        </select>
      </div>
      <div>
        <label className="block text-xs text-[#8497a1] mb-1">Notlar</label>
        <textarea
          name="notes"
          defaultValue={student['notes'] as string ?? ''}
          rows={3}
          className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#14b8cf] resize-none"
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="px-6 py-2 bg-[#14b8cf] text-[#062131] font-semibold rounded-lg text-sm hover:bg-[#0fa3b8] disabled:opacity-60 transition-colors"
      >
        {saved ? '✓ Kaydedildi' : pending ? 'Kaydediliyor…' : 'Kaydet'}
      </button>
      </form>
      <FormImageCard studentId={studentId} formKey={student['form_image_key'] as string | null} />
    </div>
  );
}

// Öğrencinin taranmış kağıt kayıt formu — görüntüle / yükle / değiştir
function FormImageCard({ studentId, formKey }: { studentId: string; formKey: string | null }) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  // Cache-busting: yüklemeden sonra görseli tazele
  const [v, setV] = useState(0);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErr('');
    setUploading(true);
    try {
      const { base64, mediaType } = await downscaleImage(file);
      const res = await uploadStudentForm(studentId, base64, mediaType);
      if ('error' in res && res.error) { setErr(res.error); return; }
      setV((n) => n + 1);
      router.refresh();
    } catch (e2) {
      setErr((e2 as Error).message);
    } finally {
      setUploading(false);
    }
  }

  const src = `/api/panel/student-form/${studentId}?v=${v}`;

  return (
    <div className="bg-white rounded-2xl shadow-sm p-6 max-w-lg">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-[#07283b] text-sm">Kayıt Formu</h3>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={onPick} className="hidden" />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="text-xs font-semibold text-[#0b6b7a] hover:underline disabled:opacity-60"
        >
          {uploading ? 'Yükleniyor…' : formKey ? 'Değiştir' : '📷 Form yükle'}
        </button>
      </div>
      {formKey ? (
        <a href={src} target="_blank" rel="noopener noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="Kayıt formu" className="max-h-64 rounded-lg border border-[#e4e9ee]" />
        </a>
      ) : (
        <p className="text-sm text-[#8497a1]">Kayıtlı form görseli yok.</p>
      )}
      {err && <p className="text-sm text-red-600 mt-2">{err}</p>}
    </div>
  );
}

// ─── Dersler ─────────────────────────────────────────────────────────────────

function LessonsTab({ lessons }: { lessons: Lesson[] }) {
  return (
    <div className="space-y-3">
      {lessons.map((l) => (
        <LessonCard key={l.id} lesson={l} />
      ))}
      {lessons.length === 0 && (
        <div className="bg-white rounded-2xl p-8 text-center text-[#8497a1] shadow-sm">
          Ders kaydı bulunamadı.
        </div>
      )}
    </div>
  );
}

function LessonCard({ lesson }: { lesson: Lesson }) {
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState(lesson.status === 'done');
  const [notes, setNotes] = useState(lesson.instructor_notes ?? '');
  const [hours, setHours] = useState(lesson.hours?.toString() ?? '');
  const [wind, setWind] = useState(lesson.wind_kn?.toString() ?? '');
  const [saved, setSaved] = useState(false);

  function save() {
    startTransition(async () => {
      await updateLesson(lesson.id, {
        status: done ? 'done' : 'pending',
        instructor_notes: notes,
        hours: hours ? parseFloat(hours) : null,
        wind_kn: wind ? parseFloat(wind) : null,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    });
  }

  return (
    <div className={`bg-white rounded-2xl shadow-sm p-5 border-l-4 ${done ? 'border-[#14b8cf]' : 'border-[#e4e9ee]'}`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <span className="w-7 h-7 rounded-full bg-[#eef1f4] text-[#8497a1] text-xs font-bold flex items-center justify-center">
            {lesson.lesson_no}
          </span>
          <div>
            <span className="font-medium text-[#07283b] text-sm">{lesson.title}</span>
            {lesson.completed_at && (
              <div className="text-[10px] text-[#8497a1] mt-0.5">
                Tamamlandı: {new Date(lesson.completed_at).toLocaleDateString('tr-TR')}
              </div>
            )}
          </div>
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={done}
            onChange={(e) => setDone(e.target.checked)}
            className="accent-[#14b8cf] w-4 h-4"
          />
          <span className="text-xs text-[#8497a1]">Tamamlandı</span>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-3">
        <div>
          <label className="block text-xs text-[#8497a1] mb-1">Süre (saat)</label>
          <input
            type="number"
            step="0.5"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            className="w-full border border-[#e4e9ee] rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-[#14b8cf]"
          />
        </div>
        <div>
          <label className="block text-xs text-[#8497a1] mb-1">Rüzgâr (kn)</label>
          <input
            type="number"
            step="0.5"
            value={wind}
            onChange={(e) => setWind(e.target.value)}
            className="w-full border border-[#e4e9ee] rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-[#14b8cf]"
          />
        </div>
      </div>

      <textarea
        placeholder="Hoca notu…"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={2}
        className="w-full border border-[#e4e9ee] rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-[#14b8cf] resize-none mb-3"
      />

      <button
        onClick={save}
        disabled={pending}
        className="px-4 py-1.5 text-xs font-semibold bg-[#eef1f4] text-[#07283b] rounded-lg hover:bg-[#e4e9ee] disabled:opacity-60 transition-colors"
      >
        {saved ? '✓ Kaydedildi' : pending ? '…' : 'Kaydet'}
      </button>
    </div>
  );
}

// ─── Hizmetler & kısmi ödeme ─────────────────────────────────────────────────

function servicePaid(s: Service) {
  return s.payments.reduce((a, p) => a + (p.amount_eur ?? 0), 0);
}

function ServicesTab({ services, catalog, studentId, instructors, defaultInstructorId, isAdmin }: { services: Service[]; catalog: CatalogItem[]; studentId: string; instructors: Instructor[]; defaultInstructorId: string; isAdmin: boolean }) {
  const total = services.reduce((s, sv) => s + (sv.total_eur ?? 0), 0);
  const paid = services.reduce((s, sv) => s + servicePaid(sv), 0);
  const remaining = total - paid;
  const commission = services.reduce((s, sv) => s + serviceCommission({ paid: servicePaid(sv), commissionPct: sv.commission_pct ?? 0 }), 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SummaryCard label="Toplam" value={`${total}€`} color="text-[#07283b]" />
        <SummaryCard label="Ödenen" value={`${paid}€`} color="text-green-700" />
        <SummaryCard label="Kalan" value={`${remaining}€`} color={remaining > 0 ? 'text-yellow-700' : 'text-[#8497a1]'} />
        <SummaryCard label="Hoca Hakedişi" value={`${commission}€`} color="text-[#0b6b7a]" />
      </div>

      <AddServiceForm catalog={catalog} studentId={studentId} instructors={instructors} defaultInstructorId={defaultInstructorId} isAdmin={isAdmin} />

      <div className="space-y-3">
        {services.map((sv) => (
          <ServiceCard key={sv.id} service={sv} studentId={studentId} instructors={instructors} isAdmin={isAdmin} />
        ))}
        {services.length === 0 && (
          <div className="bg-white rounded-2xl p-8 text-center text-[#8497a1] text-sm shadow-sm">
            Henüz hizmet eklenmemiş. Yukarıdan ekle.
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm">
      <p className="text-xs text-[#8497a1] mb-1">{label}</p>
      <p className={`text-xl font-bold ${color}`}>{value}</p>
    </div>
  );
}

function AddServiceForm({ catalog, studentId, instructors, defaultInstructorId, isAdmin }: { catalog: CatalogItem[]; studentId: string; instructors: Instructor[]; defaultInstructorId: string; isAdmin: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [catId, setCatId] = useState('');
  const [kind, setKind] = useState('package');
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const [unit, setUnit] = useState('0');
  const [notes, setNotes] = useState('');
  const [instructorId, setInstructorId] = useState(defaultInstructorId);
  const [commissionPct, setCommissionPct] = useState(
    String(instructors.find((i) => i.id === defaultInstructorId)?.commission_pct ?? 0)
  );

  const total = (Number(qty) || 0) * (Number(unit) || 0);

  function pickCatalog(id: string) {
    setCatId(id);
    const c = catalog.find((x) => x.id === id);
    if (c) { setKind(c.kind); setName(c.name); setUnit(String(c.price_eur)); }
  }

  // Hoca değişince oranı o hocanın varsayılan oranına çek
  function pickInstructor(id: string) {
    setInstructorId(id);
    setCommissionPct(String(instructors.find((i) => i.id === id)?.commission_pct ?? 0));
  }

  function reset() {
    setCatId(''); setKind('package'); setName(''); setQty('1'); setUnit('0'); setNotes('');
    setInstructorId(defaultInstructorId);
    setCommissionPct(String(instructors.find((i) => i.id === defaultInstructorId)?.commission_pct ?? 0));
  }

  function submit() {
    if (!name.trim()) return;
    startTransition(async () => {
      await addStudentService(studentId, {
        catalog_id: catId || null,
        kind,
        name: name.trim(),
        qty: Number(qty) || 1,
        unit_price_eur: Number(unit) || 0,
        total_eur: total,
        notes: notes.trim() || null,
        instructor_id: instructorId || null,
        commission_pct: Number(commissionPct) || 0,
      });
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
        className="w-full bg-white border border-dashed border-[#14b8cf]/50 text-[#14b8cf] font-bold py-3 rounded-2xl text-sm hover:bg-[#14b8cf]/5"
      >
        + Hizmet Ekle
      </button>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm p-5 space-y-3">
      <div>
        <label className="block text-xs text-[#8497a1] mb-1">Katalogdan seç</label>
        <select
          value={catId}
          onChange={(e) => pickCatalog(e.target.value)}
          className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm bg-white"
        >
          <option value="">Özel (elle gir)</option>
          {catalog.map((c) => (
            <option key={c.id} value={c.id}>
              {KIND_LABEL[c.kind] ?? c.kind} · {c.name} — {c.price_eur}€{c.unit ? `/${c.unit}` : ''}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-[#8497a1] mb-1">Tür</label>
          <select value={kind} onChange={(e) => setKind(e.target.value)} className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm bg-white">
            {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs text-[#8497a1] mb-1">Ad</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs text-[#8497a1] mb-1">Adet</label>
          <input type="number" step="0.5" value={qty} onChange={(e) => setQty(e.target.value)} className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs text-[#8497a1] mb-1">Birim Fiyat (€)</label>
          <input type="number" step="0.01" value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm" />
        </div>
        {isAdmin && (
          <>
            <div>
              <label className="block text-xs text-[#8497a1] mb-1">Hakediş Hocası</label>
              <select value={instructorId} onChange={(e) => pickInstructor(e.target.value)} className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm bg-white">
                <option value="">Yok</option>
                {instructors.map((i) => <option key={i.id} value={i.id}>{i.name ?? '—'}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#8497a1] mb-1">Komisyon % (0 = hakediş yok)</label>
              <input type="number" step="0.5" min="0" max="100" value={commissionPct} onChange={(e) => setCommissionPct(e.target.value)} className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm" />
            </div>
          </>
        )}
      </div>

      <div>
        <label className="block text-xs text-[#8497a1] mb-1">Not (opsiyonel)</label>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm" />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-[#07283b]">Toplam: {total}€</span>
        <div className="flex gap-2">
          <button type="button" onClick={() => { reset(); setOpen(false); }} className="px-4 py-2 text-sm text-[#8497a1]">Vazgeç</button>
          <button type="button" onClick={submit} disabled={pending || !name.trim()} className="px-5 py-2 bg-[#14b8cf] text-[#062131] font-bold rounded-lg text-sm disabled:opacity-60">
            {pending ? '…' : 'Ekle'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ServiceCard({ service, studentId, instructors, isAdmin }: { service: Service; studentId: string; instructors: Instructor[]; isAdmin: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [payDate, setPayDate] = useState('');
  const [payNote, setPayNote] = useState('');
  const [editComm, setEditComm] = useState(false);
  const [instId, setInstId] = useState(service.instructor_id ?? '');
  const [commPct, setCommPct] = useState(String(service.commission_pct ?? 0));

  const total = service.total_eur ?? 0;
  const paid = servicePaid(service);
  const remaining = total - paid;
  const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : paid > 0 ? 100 : 0;

  const commission = serviceCommission({ paid, commissionPct: service.commission_pct ?? 0 });
  const instructorName = instructors.find((i) => i.id === service.instructor_id)?.name ?? null;

  function saveCommission() {
    startTransition(async () => {
      await updateStudentServiceCommission(service.id, studentId, {
        instructor_id: instId || null,
        commission_pct: Number(commPct) || 0,
      });
      setEditComm(false);
      router.refresh();
    });
  }

  function addPay() {
    const amt = Number(amount);
    if (!(amt > 0)) return;
    startTransition(async () => {
      await addServicePayment({
        serviceId: service.id,
        studentId,
        amountEur: amt,
        method,
        paidAt: payDate || null,
        notes: payNote.trim() || null,
      });
      setAmount(''); setPayDate(''); setPayNote('');
      router.refresh();
    });
  }
  function removeService() {
    if (!confirm('Hizmeti ve ödemelerini sil?')) return;
    startTransition(async () => { await deleteStudentService(service.id, studentId); router.refresh(); });
  }

  const payments = [...service.payments].sort((a, b) => (b.paid_at ?? '').localeCompare(a.paid_at ?? ''));

  return (
    <div className="bg-white rounded-2xl shadow-sm p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${KIND_COLOR[service.kind] ?? KIND_COLOR.other}`}>
              {KIND_LABEL[service.kind] ?? service.kind}
            </span>
            <span className="font-bold text-[#07283b] text-sm">{service.name}</span>
          </div>
          <div className="text-xs text-[#8497a1] mt-0.5">
            {service.qty ?? 1} × {service.unit_price_eur ?? 0}€
            {service.notes ? ` · ${service.notes}` : ''}
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-sm font-bold text-[#07283b]">{total}€</div>
          <button type="button" onClick={removeService} disabled={pending} className="text-xs text-red-600 hover:text-red-800">Sil</button>
        </div>
      </div>

      {/* İlerleme */}
      <div>
        <div className="h-2 bg-[#eef1f4] rounded-full overflow-hidden">
          <div className={`h-full ${remaining <= 0 ? 'bg-green-500' : 'bg-[#14b8cf]'}`} style={{ width: `${pct}%` }} />
        </div>
        <div className="flex justify-between text-xs mt-1">
          <span className="text-green-700 font-semibold">{paid}€ ödendi</span>
          <span className={remaining > 0 ? 'text-yellow-700 font-semibold' : 'text-[#8497a1]'}>
            {remaining > 0 ? `${remaining}€ kalan` : 'Tamamlandı ✓'}
          </span>
        </div>
      </div>

      {/* Hakediş */}
      <div className="border-t border-[#eef1f4] pt-2 text-xs">
        {!editComm ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#8497a1]">
              Hakediş:{' '}
              <span className="font-semibold text-[#0b6b7a]">{commission}€</span>
              {' '}
              <span className="text-[#8497a1]">
                (%{service.commission_pct ?? 0}{instructorName ? ` · ${instructorName}` : ' · hoca yok'})
              </span>
            </span>
            {isAdmin && (
              <button type="button" onClick={() => setEditComm(true)} className="text-[#14b8cf] hover:text-[#0b6b7a] font-semibold">
                Düzenle
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            <select value={instId} onChange={(e) => setInstId(e.target.value)} className="border border-[#e4e9ee] rounded-lg px-2 py-1 text-xs bg-white">
              <option value="">Hoca yok</option>
              {instructors.map((i) => <option key={i.id} value={i.id}>{i.name ?? '—'}</option>)}
            </select>
            <input type="number" step="0.5" min="0" max="100" value={commPct} onChange={(e) => setCommPct(e.target.value)} className="w-16 border border-[#e4e9ee] rounded-lg px-2 py-1 text-xs text-right" />
            <span className="text-[#8497a1]">%</span>
            <button type="button" onClick={saveCommission} disabled={pending} className="text-[#14b8cf] hover:text-[#0b6b7a] font-semibold">Kaydet</button>
            <button type="button" onClick={() => { setEditComm(false); setInstId(service.instructor_id ?? ''); setCommPct(String(service.commission_pct ?? 0)); }} className="text-[#8497a1]">Vazgeç</button>
          </div>
        )}
      </div>

      {/* Ödemeler */}
      {payments.length > 0 && (
        <ul className="space-y-1">
          {payments.map((p) => (
            <PaymentLine key={p.id} p={p} studentId={studentId} />
          ))}
        </ul>
      )}

      {/* Ödeme ekle */}
      {remaining > 0 && (
        <div className="space-y-2 border-t border-[#eef1f4] pt-2">
          <div className="flex gap-2">
            <input
              type="number"
              step="0.01"
              placeholder="Tutar €"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="flex-1 min-w-0 border border-[#e4e9ee] rounded-lg px-3 py-1.5 text-sm"
            />
            <select value={method} onChange={(e) => setMethod(e.target.value)} className="border border-[#e4e9ee] rounded-lg px-2 py-1.5 text-sm bg-white">
              <option value="cash">Nakit</option>
              <option value="card">Kart</option>
              <option value="transfer">Havale</option>
            </select>
            <input
              type="date"
              value={payDate}
              onChange={(e) => setPayDate(e.target.value)}
              className="border border-[#e4e9ee] rounded-lg px-2 py-1.5 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Açıklama (opsiyonel — sonradan da yazılabilir)"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              className="flex-1 min-w-0 border border-[#e4e9ee] rounded-lg px-3 py-1.5 text-sm"
            />
            <button type="button" onClick={addPay} disabled={pending || !(Number(amount) > 0)} className="bg-[#14b8cf] text-[#062131] font-bold px-4 py-1.5 rounded-lg text-sm disabled:opacity-60 shrink-0">
              Öde
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PaymentLine({ p, studentId }: { p: ServicePayment; studentId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [edit, setEdit] = useState(false);
  const [notes, setNotes] = useState(p.notes ?? '');
  const [date, setDate] = useState(p.paid_at ? p.paid_at.slice(0, 10) : '');

  const methodLabel = p.method === 'card' ? 'Kart' : p.method === 'transfer' ? 'Havale' : 'Nakit';

  function save() {
    startTransition(async () => {
      await updatePayment(p.id, studentId, { notes: notes.trim() || null, paidAt: date || undefined });
      setEdit(false);
      router.refresh();
    });
  }
  function remove() {
    startTransition(async () => { await deletePayment(p.id, studentId); router.refresh(); });
  }

  if (edit) {
    return (
      <li className="bg-[#eef1f4] rounded-lg px-2.5 py-2 space-y-1.5">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-[#07283b]">{p.amount_eur}€ · {methodLabel}</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="border border-[#e4e9ee] rounded px-1.5 py-0.5 text-xs bg-white" />
        </div>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Açıklama"
          className="w-full border border-[#e4e9ee] rounded px-2 py-1 text-xs bg-white"
        />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setEdit(false)} className="text-xs text-[#8497a1]">Vazgeç</button>
          <button type="button" onClick={save} disabled={pending} className="text-xs bg-[#14b8cf] text-[#062131] font-bold px-2 py-0.5 rounded">Kaydet</button>
        </div>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-2 text-xs bg-[#eef1f4] rounded-lg px-2.5 py-1.5">
      <span className="text-[#07283b] font-semibold shrink-0">{p.amount_eur}€</span>
      <span className="text-[#8497a1] truncate flex-1 min-w-0">
        {methodLabel}
        {p.paid_at ? ` · ${new Date(p.paid_at).toLocaleDateString('tr-TR')}` : ''}
        {p.notes ? ` · ${p.notes}` : ''}
      </span>
      <button type="button" onClick={() => setEdit(true)} disabled={pending} className="text-[#8497a1] hover:text-[#07283b] shrink-0" aria-label="Düzenle">✎</button>
      <button type="button" onClick={remove} disabled={pending} className="text-red-600 hover:text-red-800 shrink-0" aria-label="Sil">✕</button>
    </li>
  );
}

// ─── Medya ───────────────────────────────────────────────────────────────────

function MediaTab({ media, studentId }: { media: Media[]; studentId: string }) {
  if (media.length === 0) {
    return (
      <div className="bg-white rounded-2xl shadow-sm p-8 text-center text-[#8497a1]">
        Bu öğrenciye henüz medya atanmamış.
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
      {media.map((m) => (
        <MediaCard key={m.id} media={m} studentId={studentId} />
      ))}
    </div>
  );
}

function MediaCard({ media, studentId }: { media: Media; studentId: string }) {
  const [pending, startTransition] = useTransition();
  const [downloadable, setDownloadable] = useState(media.downloadable);

  function toggle() {
    startTransition(async () => {
      await toggleMediaDownloadable(media.id, !downloadable, studentId);
      setDownloadable(!downloadable);
    });
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
      <div className="aspect-square bg-[#eef1f4] flex items-center justify-center text-4xl">
        {media.type === 'video' ? '🎬' : '📷'}
      </div>
      <div className="p-3">
        <p className="text-xs text-[#8497a1] mb-2 truncate">{media.r2_key}</p>
        <button
          onClick={toggle}
          disabled={pending}
          className={`w-full text-xs font-semibold py-1.5 rounded-lg transition-colors ${
            downloadable
              ? 'bg-green-100 text-green-800 hover:bg-green-200'
              : 'bg-[#eef1f4] text-[#8497a1] hover:bg-[#e4e9ee]'
          }`}
        >
          {downloadable ? '🔓 İndirilebilir' : '🔒 Kilitli — Aç'}
        </button>
      </div>
    </div>
  );
}

