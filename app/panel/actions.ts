'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createAuthClient, createAdminClient, getUserRole } from '@/lib/supabase-server';
import { uploadObject } from '@/lib/r2';

// ─── Auth ─────────────────────────────────────────────────────────────────────

export async function login(formData: FormData) {
  const supabase = await createAuthClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  });
  if (error) return { error: error.message };

  // Rol bazlı yönlendirme
  const { role, active } = await getUserRole();
  if (!active || !role) {
    await supabase.auth.signOut();
    return { error: 'Hesabınız aktif değil veya yetki bulunamadı.' };
  }
  if (role === 'student') {
    await supabase.auth.signOut();
    return { error: 'Öğrenciler /ogrenci adresinden giriş yapmalıdır.' };
  }
  // admin ve instructor (hoca) panele girer
  redirect('/panel');
}

export async function logout() {
  const supabase = await createAuthClient();
  await supabase.auth.signOut();
  redirect('/panel/login');
}

// ─── Bookings ─────────────────────────────────────────────────────────────────

const LESSON_TITLES = [
  'Teori & Uçurtma Kontrolü',
  'Body Drag & Su Güvenliği',
  'Twintip Sürüş Temelleri',
  'Yön Değiştirme & Kontrol',
  'Bağımsız Sürüş',
];

export async function approveBooking(bookingId: string) {
  const db = createAdminClient();

  const { data: booking } = await db
    .from('bookings')
    .select('*')
    .eq('id', bookingId)
    .single();

  if (!booking) return { error: 'Ön kayıt bulunamadı' };

  // Create student
  const { data: student, error: sErr } = await db
    .from('students')
    .insert({
      name: booking.name,
      contact: booking.contact,
      language: booking.language,
      level: booking.level,
      status: 'active',
    })
    .select('id')
    .single();

  if (sErr) return { error: sErr.message };

  // Create 5 lesson_progress entries
  const lessons = LESSON_TITLES.map((title, i) => ({
    student_id: student.id,
    lesson_no: i + 1,
    title,
    status: 'pending',
  }));
  await db.from('lesson_progress').insert(lessons);

  // Update booking
  await db
    .from('bookings')
    .update({ status: 'confirmed', student_id: student.id })
    .eq('id', bookingId);

  revalidatePath('/panel/on-kayitlar');
  revalidatePath('/panel/ogrenciler');
  revalidatePath('/panel');
  return { ok: true, studentId: student.id };
}

export async function rejectBooking(bookingId: string, reason?: string) {
  const db = createAdminClient();
  await db
    .from('bookings')
    .update({ status: 'cancelled', notes: reason ?? null })
    .eq('id', bookingId);
  revalidatePath('/panel/on-kayitlar');
  revalidatePath('/panel');
  return { ok: true };
}

// ─── Students ─────────────────────────────────────────────────────────────────

export async function updateStudent(id: string, data: Record<string, unknown>) {
  const db = createAdminClient();
  const { error } = await db.from('students').update(data).eq('id', id);
  if (error) return { error: error.message };
  revalidatePath(`/panel/ogrenciler/${id}`);
  revalidatePath('/panel/ogrenciler');
  return { ok: true };
}

export async function updateLesson(id: string, data: Record<string, unknown>) {
  const db = createAdminClient();
  const payload = { ...data };
  if (payload['status'] === 'done' && !payload['completed_at']) {
    payload['completed_at'] = new Date().toISOString();
  }
  const { error } = await db.from('lesson_progress').update(payload).eq('id', id);
  if (error) return { error: error.message };
  revalidatePath('/panel/ogrenciler');
  return { ok: true };
}

export async function addPayment(studentId: string, data: Record<string, unknown>) {
  const db = createAdminClient();
  const { error } = await db.from('payments').insert({ student_id: studentId, ...data });
  if (error) return { error: error.message };
  revalidatePath(`/panel/ogrenciler/${studentId}`);
  return { ok: true };
}

export async function togglePaymentPaid(paymentId: string, paid: boolean, studentId: string) {
  const db = createAdminClient();
  await db
    .from('payments')
    .update({ paid, paid_at: paid ? new Date().toISOString() : null })
    .eq('id', paymentId);
  revalidatePath(`/panel/ogrenciler/${studentId}`);
  return { ok: true };
}

// ─── Hizmet kataloğu (admin) ──────────────────────────────────────────────────

export async function createCatalogItem(data: Record<string, unknown>) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  const { error } = await db.from('service_catalog').insert(data);
  if (error) return { error: error.message };
  revalidatePath('/panel/ayarlar');
  return { ok: true };
}

export async function updateCatalogItem(id: string, data: Record<string, unknown>) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  const { error } = await db.from('service_catalog').update(data).eq('id', id);
  if (error) return { error: error.message };
  revalidatePath('/panel/ayarlar');
  return { ok: true };
}

export async function deleteCatalogItem(id: string) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  await db.from('service_catalog').delete().eq('id', id);
  revalidatePath('/panel/ayarlar');
  return { ok: true };
}

// ─── Öğrenci hizmetleri + kısmi ödeme ────────────────────────────────────────

export async function addStudentService(studentId: string, data: {
  catalog_id?: string | null;
  kind: string;
  name: string;
  qty?: number;
  unit_price_eur?: number;
  total_eur?: number;
  notes?: string | null;
  instructor_id?: string | null;   // hakediş hocası; boşsa öğrencinin atanan hocası
  commission_pct?: number | null;  // hizmet oranı; boşsa hocanın varsayılan oranı
}) {
  const { role, userId } = await getUserRole();
  if (!userId || (role !== 'admin' && role !== 'instructor')) return { error: 'Yetkisiz' };
  const qty = data.qty ?? 1;
  const unit = data.unit_price_eur ?? 0;
  const total = data.total_eur ?? qty * unit;
  const db = createAdminClient();

  // Hakediş hocası: verilmezse öğrencinin atanan hocası.
  let instructorId = data.instructor_id ?? null;
  if (!instructorId) {
    const { data: st } = await db.from('students').select('assigned_instructor').eq('id', studentId).maybeSingle();
    instructorId = (st?.assigned_instructor as string | null) ?? null;
  }
  // Oran: verilmezse hocanın varsayılan komisyon oranı kopyalanır.
  let commissionPct = data.commission_pct;
  if ((commissionPct === undefined || commissionPct === null) && instructorId) {
    const { data: prof } = await db.from('profiles').select('commission_pct').eq('id', instructorId).maybeSingle();
    commissionPct = Number(prof?.commission_pct ?? 0);
  }

  const { error } = await db.from('student_services').insert({
    student_id: studentId,
    catalog_id: data.catalog_id ?? null,
    kind: data.kind,
    name: data.name,
    qty,
    unit_price_eur: unit,
    total_eur: total,
    notes: data.notes ?? null,
    instructor_id: instructorId,
    commission_pct: Number(commissionPct ?? 0),
  });
  if (error) return { error: error.message };
  revalidatePath(`/panel/ogrenciler/${studentId}`);
  revalidatePath('/panel/odemeler');
  revalidatePath('/panel/hakedis');
  return { ok: true };
}

export async function updateStudentServiceCommission(
  id: string,
  studentId: string,
  data: { instructor_id?: string | null; commission_pct?: number | null }
) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const payload: Record<string, unknown> = {};
  if ('instructor_id' in data) payload.instructor_id = data.instructor_id || null;
  if ('commission_pct' in data) payload.commission_pct = Number(data.commission_pct ?? 0);
  const db = createAdminClient();
  const { error } = await db.from('student_services').update(payload).eq('id', id);
  if (error) return { error: error.message };
  revalidatePath(`/panel/ogrenciler/${studentId}`);
  revalidatePath('/panel/odemeler');
  revalidatePath('/panel/hakedis');
  return { ok: true };
}

export async function deleteStudentService(id: string, studentId: string) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  await db.from('student_services').delete().eq('id', id);
  revalidatePath(`/panel/ogrenciler/${studentId}`);
  revalidatePath('/panel/odemeler');
  return { ok: true };
}

export async function addServicePayment(input: {
  serviceId: string;
  studentId: string;
  amountEur: number;
  method?: string;
  notes?: string | null;
  paidAt?: string | null;   // "YYYY-MM-DD" veya ISO; boşsa şimdi
}) {
  const { role, userId } = await getUserRole();
  if (!userId || (role !== 'admin' && role !== 'instructor')) return { error: 'Yetkisiz' };
  if (!(input.amountEur > 0)) return { error: 'Geçerli tutar gir' };
  const db = createAdminClient();
  const { error } = await db.from('payments').insert({
    student_id: input.studentId,
    service_id: input.serviceId,
    amount_eur: input.amountEur,
    method: input.method ?? 'cash',
    paid: true,
    paid_at: input.paidAt ? new Date(input.paidAt).toISOString() : new Date().toISOString(),
    notes: input.notes ?? null,
  });
  if (error) return { error: error.message };
  revalidatePath(`/panel/ogrenciler/${input.studentId}`);
  revalidatePath('/panel/odemeler');
  return { ok: true };
}

// Ödeme kaydını sonradan düzenle (açıklama / tarih)
export async function updatePayment(id: string, studentId: string, data: { notes?: string | null; paidAt?: string | null }) {
  const { role, userId } = await getUserRole();
  if (!userId || (role !== 'admin' && role !== 'instructor')) return { error: 'Yetkisiz' };
  const payload: Record<string, unknown> = {};
  if ('notes' in data) payload.notes = data.notes ?? null;
  if (data.paidAt) payload.paid_at = new Date(data.paidAt).toISOString();
  const db = createAdminClient();
  const { error } = await db.from('payments').update(payload).eq('id', id);
  if (error) return { error: error.message };
  revalidatePath(`/panel/ogrenciler/${studentId}`);
  revalidatePath('/panel/odemeler');
  return { ok: true };
}

export async function deletePayment(id: string, studentId: string) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  await db.from('payments').delete().eq('id', id);
  revalidatePath(`/panel/ogrenciler/${studentId}`);
  revalidatePath('/panel/odemeler');
  return { ok: true };
}

// ─── Settings ─────────────────────────────────────────────────────────────────

export async function updateSiteSettings(data: Record<string, unknown>) {
  const db = createAdminClient();
  const { error } = await db.from('site_settings').update(data).eq('id', 1);
  if (error) return { error: error.message };
  revalidatePath('/panel/ayarlar');
  return { ok: true };
}

export async function updateWindBand(level: string, data: Record<string, unknown>) {
  const db = createAdminClient();
  const { error } = await db.from('wind_bands').update(data).eq('level', level);
  if (error) return { error: error.message };
  revalidatePath('/panel/ayarlar');
  return { ok: true };
}

// ─── Media ────────────────────────────────────────────────────────────────────

export async function toggleMediaDownloadable(
  mediaId: string,
  downloadable: boolean,
  studentId: string
) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  await db.from('student_media').update({ downloadable }).eq('id', mediaId);
  revalidatePath(`/panel/ogrenciler/${studentId}`);
  revalidatePath('/panel/medya');
  return { ok: true };
}

export async function setMediaDownloadable(mediaId: string, downloadable: boolean) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  await db.from('student_media').update({ downloadable }).eq('id', mediaId);
  revalidatePath('/panel/medya');
  return { ok: true };
}

export async function deleteMedia(mediaId: string) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  const { data: m } = await db.from('student_media').select('r2_key').eq('id', mediaId).maybeSingle();
  await db.from('student_media').delete().eq('id', mediaId);
  if (m?.r2_key) {
    const { deleteObject } = await import('@/lib/r2');
    await deleteObject(m.r2_key as string);
  }
  revalidatePath('/panel/medya');
  return { ok: true };
}

// ─── Instructors (admin only) ────────────────────────────────────────────────

export async function createInstructor(formData: FormData) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };

  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const name = String(formData.get('name') ?? '').trim();
  if (!email || !password || !name) return { error: 'Tüm alanlar zorunlu' };
  if (password.length < 8) return { error: 'Şifre en az 8 karakter olmalı' };

  const db = createAdminClient();
  const { data: created, error: authErr } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (authErr || !created?.user) return { error: authErr?.message ?? 'Auth oluşturulamadı' };

  const { error: profErr } = await db
    .from('profiles')
    .insert({ id: created.user.id, name, role: 'instructor', active: true });
  if (profErr) {
    // rollback auth
    await db.auth.admin.deleteUser(created.user.id);
    return { error: profErr.message };
  }
  revalidatePath('/panel/hocalar');
  return { ok: true };
}

export async function setInstructorCommission(profileId: string, pct: number) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const value = Number(pct);
  if (!Number.isFinite(value) || value < 0 || value > 100) return { error: 'Oran 0-100 arası olmalı' };
  const db = createAdminClient();
  const { error } = await db.from('profiles').update({ commission_pct: value }).eq('id', profileId);
  if (error) return { error: error.message };
  revalidatePath('/panel/hocalar');
  revalidatePath('/panel/hakedis');
  return { ok: true };
}

export async function addInstructorPayout(input: {
  instructorId: string;
  amountEur: number;
  note?: string | null;
  paidAt?: string | null;   // "YYYY-MM-DD" veya ISO; boşsa şimdi
}) {
  const { role, userId } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  if (!input.instructorId) return { error: 'Hoca seç' };
  if (!(input.amountEur > 0)) return { error: 'Geçerli tutar gir' };
  const db = createAdminClient();
  const { error } = await db.from('instructor_payouts').insert({
    instructor_id: input.instructorId,
    amount_eur: input.amountEur,
    note: input.note ?? null,
    paid_at: input.paidAt ? new Date(input.paidAt).toISOString() : new Date().toISOString(),
    created_by: userId,
  });
  if (error) return { error: error.message };
  revalidatePath('/panel/hakedis');
  return { ok: true };
}

export async function deleteInstructorPayout(id: string) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  const { error } = await db.from('instructor_payouts').delete().eq('id', id);
  if (error) return { error: error.message };
  revalidatePath('/panel/hakedis');
  return { ok: true };
}

export async function toggleInstructorActive(profileId: string, active: boolean) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  await db.from('profiles').update({ active }).eq('id', profileId);
  revalidatePath('/panel/hocalar');
  return { ok: true };
}

export async function deleteInstructor(profileId: string) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  // Önce öğrencilerin atamasını boşalt
  await db.from('students').update({ assigned_instructor: null }).eq('assigned_instructor', profileId);
  await db.from('profiles').delete().eq('id', profileId);
  await db.auth.admin.deleteUser(profileId);
  revalidatePath('/panel/hocalar');
  return { ok: true };
}

// ─── Galeri (admin) ───────────────────────────────────────────────────────────

function slugify(s: string): string {
  const map: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', İ: 'i' };
  return s
    .split('')
    .map((c) => map[c] ?? c)
    .join('')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'albom';
}

export async function createAlbum(data: {
  title_tr: string; title_en?: string; title_bg?: string; title_ro?: string; category?: string;
}) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  if (!data.title_tr.trim()) return { error: 'Başlık gerekli' };
  const db = createAdminClient();
  let slug = slugify(data.title_tr);
  // benzersizleştir
  const { data: exists } = await db.from('gallery_albums').select('id').eq('slug', slug).maybeSingle();
  if (exists) slug = `${slug}-${Math.floor(Date.now() % 100000)}`;
  const { data: album, error } = await db
    .from('gallery_albums')
    .insert({
      slug,
      title_tr: data.title_tr.trim(),
      title_en: data.title_en?.trim() || null,
      title_bg: data.title_bg?.trim() || null,
      title_ro: data.title_ro?.trim() || null,
      category: data.category?.trim() || null,
    })
    .select('id')
    .single();
  if (error) return { error: error.message };
  revalidatePath('/panel/galeri');
  return { ok: true, albumId: album.id };
}

export async function updateAlbum(id: string, data: Record<string, unknown>) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  const { error } = await db.from('gallery_albums').update(data).eq('id', id);
  if (error) return { error: error.message };
  revalidatePath('/panel/galeri');
  return { ok: true };
}

export async function deleteAlbum(id: string) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  const { data: items } = await db.from('gallery_items').select('r2_key').eq('album_id', id);
  await db.from('gallery_albums').delete().eq('id', id);
  const { deleteObject } = await import('@/lib/r2');
  for (const it of items ?? []) {
    if (it.r2_key) await deleteObject(it.r2_key as string);
  }
  revalidatePath('/panel/galeri');
  return { ok: true };
}

export async function deleteGalleryItem(id: string) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  const { data: item } = await db.from('gallery_items').select('r2_key').eq('id', id).maybeSingle();
  await db.from('gallery_items').delete().eq('id', id);
  if (item?.r2_key) {
    const { deleteObject } = await import('@/lib/r2');
    await deleteObject(item.r2_key as string);
  }
  revalidatePath('/panel/galeri');
  return { ok: true };
}

export async function setAlbumCover(albumId: string, key: string) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  await db.from('gallery_albums').update({ cover_key: key }).eq('id', albumId);
  revalidatePath('/panel/galeri');
  return { ok: true };
}

// ─── Sessions (planlanmış dersler) ───────────────────────────────────────────

export async function createSession(input: {
  studentId: string;
  scheduledAt: string;       // ISO timestamp
  durationHours?: number;
  instructorId?: string;     // admin override
  note?: string;
}) {
  const { role, userId } = await getUserRole();
  if (!userId || (role !== 'admin' && role !== 'instructor')) return { error: 'Yetkisiz' };

  const instructor_id = role === 'admin' ? (input.instructorId ?? userId) : userId;

  const db = createAdminClient();

  // Aynı saatte çakışma + kapasite kontrolü (slot sayısı = aktif hoca sayısı).
  const { data: sameHour } = await db
    .from('sessions')
    .select('instructor_id')
    .eq('scheduled_at', input.scheduledAt)
    .in('status', ['planned', 'done']);
  if (sameHour && sameHour.length > 0) {
    if (sameHour.some((e) => e.instructor_id === instructor_id)) {
      return { error: 'Bu hoca o saatte dolu' };
    }
    const { count } = await db
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('active', true)
      .in('role', ['admin', 'instructor']);
    const capacity = Math.max(1, count ?? 1);
    if (sameHour.length >= capacity) {
      return { error: 'Bu saat dolu (tüm hocalar dolu)' };
    }
  }

  const { data, error } = await db
    .from('sessions')
    .insert({
      student_id: input.studentId,
      instructor_id,
      scheduled_at: input.scheduledAt,
      duration_hours: input.durationHours ?? 1.5,
      status: 'planned',
      note: input.note ?? null,
      created_by: userId,
    })
    .select('id')
    .single();
  if (error) return { error: error.message };

  revalidatePath('/panel/takvim');
  revalidatePath('/panel');
  revalidatePath(`/panel/ogrenciler/${input.studentId}`);
  return { ok: true, sessionId: data.id };
}

export async function completeSession(input: {
  sessionId: string;
  lessonProgressId?: string;   // hangi müfredat dersi tamamlandı
  windKn?: number;
  note?: string;
}) {
  const { role, userId } = await getUserRole();
  if (!userId || (role !== 'admin' && role !== 'instructor')) return { error: 'Yetkisiz' };

  const db = createAdminClient();

  // Session güncelle
  const now = new Date().toISOString();
  const { data: sess, error: sErr } = await db
    .from('sessions')
    .update({
      status: 'done',
      completed_at: now,
      wind_kn: input.windKn ?? null,
      note: input.note ?? null,
      lesson_progress_id: input.lessonProgressId ?? null,
    })
    .eq('id', input.sessionId)
    .select('student_id, instructor_id')
    .single();
  if (sErr) return { error: sErr.message };

  // Hoca kendi olmayanı tamamlayamaz (RLS ek olarak server-side kontrol)
  if (role === 'instructor' && sess.instructor_id !== userId) {
    return { error: 'Yalnız kendi session\'ınızı tamamlayabilirsiniz' };
  }

  // İlgili müfredat dersini de "done" yap
  if (input.lessonProgressId) {
    await db
      .from('lesson_progress')
      .update({
        status: 'done',
        completed_at: now,
        wind_kn: input.windKn ?? null,
        instructor_id: userId,
        instructor_notes: input.note ?? null,
      })
      .eq('id', input.lessonProgressId);
  }

  revalidatePath('/panel/takvim');
  revalidatePath('/panel');
  revalidatePath(`/panel/ogrenciler/${sess.student_id}`);
  revalidatePath('/ogrenci');
  return { ok: true };
}

export async function cancelSession(sessionId: string) {
  const { role, userId } = await getUserRole();
  if (!userId || (role !== 'admin' && role !== 'instructor')) return { error: 'Yetkisiz' };

  const db = createAdminClient();
  const { data: sess } = await db.from('sessions').select('instructor_id, student_id').eq('id', sessionId).single();
  if (!sess) return { error: 'Session bulunamadı' };
  if (role === 'instructor' && sess.instructor_id !== userId) {
    return { error: 'Yalnız kendi session\'ınızı iptal edebilirsiniz' };
  }

  await db.from('sessions').update({ status: 'cancelled' }).eq('id', sessionId);
  revalidatePath('/panel/takvim');
  revalidatePath(`/panel/ogrenciler/${sess.student_id}`);
  return { ok: true };
}

// ─── Hoca: kendi öğrencisini ekle ─────────────────────────────────────────────

export async function createStudentForInstructor(formData: FormData) {
  const { role, userId } = await getUserRole();
  if (!userId || (role !== 'admin' && role !== 'instructor')) return { error: 'Yetkisiz' };

  const name = String(formData.get('name') ?? '').trim();
  if (!name) return { error: 'Ad gerekli' };

  const contact = String(formData.get('contact') ?? '').trim() || null;
  const email = String(formData.get('email') ?? '').trim() || null;
  // Seviye seçilmezse yeni öğrenci varsayılan başlangıç (liste "?" göstermesin)
  const level = String(formData.get('level') ?? '').trim() || 'beginner';
  const language = String(formData.get('language') ?? '').trim() || null;
  const gender = String(formData.get('gender') ?? '').trim() || null;
  const birth_date = String(formData.get('birth_date') ?? '').trim() || null;
  const weightRaw = String(formData.get('weight_kg') ?? '').trim();
  const weight_kg = weightRaw ? Number(weightRaw) : null;
  const nationality = String(formData.get('nationality') ?? '').trim() || null;
  const notes = String(formData.get('notes') ?? '').trim() || null;
  // Form (migration 015) ek alanları
  const national_id = String(formData.get('national_id') ?? '').trim() || null;
  const address = String(formData.get('address') ?? '').trim() || null;
  const occupation = String(formData.get('occupation') ?? '').trim() || null;
  const other_sports = String(formData.get('other_sports') ?? '').trim() || null;
  const prior_kite_experience = String(formData.get('prior_kite_experience') ?? '').trim() || null;
  const emergency_contact = String(formData.get('emergency_contact') ?? '').trim() || null;
  const emergency_phone = String(formData.get('emergency_phone') ?? '').trim() || null;
  const emergency_relation = String(formData.get('emergency_relation') ?? '').trim() || null;
  const heightRaw = String(formData.get('height_cm') ?? '').trim();
  const height_cm = heightRaw ? Number(heightRaw) : null;
  const canSwimRaw = String(formData.get('can_swim') ?? '').trim();
  const can_swim = canSwimRaw === 'yes' ? true : canSwimRaw === 'no' ? false : null;
  // Hoca kendine atar; admin manuel seçebilir ama bu form her ikisi için de basit
  const assigned = String(formData.get('assigned_instructor') ?? '').trim() || (role === 'instructor' ? userId : null);

  const db = createAdminClient();
  const payload: Record<string, unknown> = {
    name,
    contact,
    email,
    level,
    language,
    weight_kg,
    assigned_instructor: assigned,
    status: 'active',
  };
  // Yeni kolonlar (migration 010) — yalnız doluysa gönder ki migration
  // uygulanmadan da öğrenci oluşturma çalışsın.
  if (gender) payload.gender = gender;
  if (birth_date) payload.birth_date = birth_date;
  if (nationality) payload.nationality = nationality;
  if (notes) payload.notes = notes;
  // Form ek alanları (migration 015) — yalnız dolu olanı gönder
  if (national_id) payload.national_id = national_id;
  if (address) payload.address = address;
  if (occupation) payload.occupation = occupation;
  if (other_sports) payload.other_sports = other_sports;
  if (prior_kite_experience) payload.prior_kite_experience = prior_kite_experience;
  if (emergency_contact) payload.emergency_contact = emergency_contact;
  if (emergency_phone) payload.emergency_phone = emergency_phone;
  if (emergency_relation) payload.emergency_relation = emergency_relation;
  if (height_cm != null && !Number.isNaN(height_cm)) payload.height_cm = height_cm;
  if (can_swim != null) payload.can_swim = can_swim;

  const { data: student, error } = await db
    .from('students')
    .insert(payload)
    .select('id')
    .single();
  if (error) return { error: error.message };

  // 5 ders oluştur
  const lessons = LESSON_TITLES.map((title, i) => ({
    student_id: student.id,
    lesson_no: i + 1,
    title,
    status: 'pending',
  }));
  await db.from('lesson_progress').insert(lessons);

  // Taranan kayıt formu görselini R2'ye arşivle (varsa)
  const formB64 = String(formData.get('form_image_base64') ?? '');
  const formType = String(formData.get('form_image_type') ?? 'image/jpeg');
  if (formB64) {
    const key = await storeStudentForm(student.id, formB64, formType);
    if (key) await db.from('students').update({ form_image_key: key }).eq('id', student.id);
  }

  revalidatePath('/panel/ogrenciler');
  revalidatePath('/panel');
  return { ok: true, studentId: student.id };
}

// Kayıt formu görselini R2'ye yükler, key döner (yoksa null). Private prefix: students/<id>/form/
async function storeStudentForm(studentId: string, base64: string, mediaType: string): Promise<string | null> {
  const ext = mediaType === 'image/png' ? 'png' : mediaType === 'image/webp' ? 'webp' : 'jpg';
  const key = `students/${studentId}/form/${crypto.randomUUID()}.${ext}`;
  const buf = Buffer.from(base64, 'base64');
  const ok = await uploadObject(key, buf, mediaType);
  return ok ? key : null;
}

// Detay ekranından kayıt formu görselini yükle/değiştir
export async function uploadStudentForm(studentId: string, base64: string, mediaType: string) {
  const { role, userId } = await getUserRole();
  if (!userId || (role !== 'admin' && role !== 'instructor')) return { error: 'Yetkisiz' };
  if (!base64) return { error: 'Görsel yok' };
  if (base64.length > 10_000_000) return { error: 'Görsel çok büyük' };
  const key = await storeStudentForm(studentId, base64, mediaType);
  if (!key) return { error: 'Yükleme başarısız (R2 yapılandırması?)' };
  const db = createAdminClient();
  const { error } = await db.from('students').update({ form_image_key: key }).eq('id', studentId);
  if (error) return { error: error.message };
  revalidatePath(`/panel/ogrenciler/${studentId}`);
  return { ok: true, key };
}

// Kayıt formu fotoğrafından AI ile alan çıkarımı (yeni öğrenci formunu doldurmak için)
export async function extractStudentForm(base64: string, mediaType: string) {
  const { role, userId } = await getUserRole();
  if (!userId || (role !== 'admin' && role !== 'instructor')) return { error: 'Yetkisiz' };
  if (!base64) return { error: 'Görsel yok' };
  // ~8MB base64 üst sınırı (kabaca 6MB dosya)
  if (base64.length > 8_000_000) return { error: 'Görsel çok büyük (en fazla ~6MB)' };

  const { extractStudentForm: run } = await import('@/lib/student-ocr');
  const res = await run(base64, mediaType);
  if (!res.ok) return { error: res.error };
  return { ok: true, fields: res.data };
}

// ─── Blog (admin + AI) ────────────────────────────────────────────────────────

export async function createBlogPost() {
  const { role, userId } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  const { data, error } = await db
    .from('blog_posts')
    .insert({ status: 'draft', author: userId })
    .select('id')
    .single();
  if (error) return { error: error.message };
  revalidatePath('/panel/blog');
  return { ok: true, id: data.id as string };
}

export async function updateBlogNotes(id: string, notes: string) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  const { error } = await db.from('blog_posts').update({ draft_notes: notes }).eq('id', id);
  if (error) return { error: error.message };
  return { ok: true };
}

export async function generateBlogPost(id: string) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  const { data: post } = await db.from('blog_posts').select('draft_notes, media').eq('id', id).maybeSingle();
  if (!post) return { error: 'Yazı bulunamadı' };
  const notes = String(post.draft_notes ?? '').trim();
  if (!notes) return { error: 'Önce konu notları yaz' };
  const media = ((post.media as unknown as { key: string; type: string }[]) ?? []).map((m, i) => ({ index: i + 1, type: m.type }));

  const { generateBlogTR } = await import('@/lib/blog-ai');
  const gen = await generateBlogTR({ draftNotes: notes, media });
  if (!gen.ok) return { error: gen.error };
  const trDoc = gen.data;

  // Slug benzersizleştir
  let slug = (trDoc.slug || slugify(trDoc.title || 'yazi')).slice(0, 70);
  const { data: clash } = await db.from('blog_posts').select('id').eq('slug', slug).neq('id', id).maybeSingle();
  if (clash) slug = `${slug}-${Math.floor(Date.now() % 100000)}`;

  // Yalnız Türkçe sakla (çeviri onaydan sonra ayrı adımda)
  const blocks = (trDoc.blocks ?? []).map((b) =>
    b.type === 'img'
      ? { type: 'img', index: b.index, caption: { tr: b.caption ?? '' } }
      : { type: b.type, text: { tr: b.text ?? '' } }
  );
  const { error } = await db
    .from('blog_posts')
    .update({
      slug,
      title: { tr: trDoc.title },
      excerpt: { tr: trDoc.excerpt },
      blocks,
      instagram: { caption: { tr: trDoc.instagram?.caption ?? '' }, hashtags: trDoc.instagram?.hashtags ?? [], mentions: trDoc.instagram?.mentions ?? [] },
    })
    .eq('id', id);
  if (error) return { error: error.message };
  revalidatePath('/panel/blog');
  revalidatePath(`/panel/blog/${id}`);
  return { ok: true };
}

// Türkçe onaylandıktan sonra diğer dillere çevir
export async function translateBlogPost(id: string) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  const { data: post } = await db.from('blog_posts').select('slug, title, excerpt, blocks, instagram').eq('id', id).maybeSingle();
  if (!post) return { error: 'Yazı bulunamadı' };
  const trTitle = (post.title as { tr?: string } | null)?.tr;
  if (!trTitle) return { error: 'Önce Türkçe içerik üret' };

  type LB = { type: string; text?: { tr?: string }; index?: number; caption?: { tr?: string } };
  const ig = (post.instagram as { caption?: { tr?: string }; hashtags?: string[]; mentions?: string[] } | null) ?? {};
  const trDoc = {
    slug: String(post.slug ?? ''),
    title: trTitle,
    excerpt: (post.excerpt as { tr?: string } | null)?.tr ?? '',
    blocks: ((post.blocks as unknown as LB[]) ?? []).map((b) =>
      b.type === 'img'
        ? { type: 'img' as const, index: b.index ?? 1, caption: b.caption?.tr ?? '' }
        : { type: (b.type as 'h2' | 'p' | 'quote'), text: b.text?.tr ?? '' }
    ),
    instagram: { caption: ig.caption?.tr ?? '', hashtags: ig.hashtags ?? [], mentions: ig.mentions ?? [] },
  };

  const { translateBlog } = await import('@/lib/blog-ai');
  const res = await translateBlog(trDoc);
  if (!res.ok) return { error: res.error };
  const { error } = await db
    .from('blog_posts')
    .update({ title: res.data.title, excerpt: res.data.excerpt, blocks: res.data.blocks, instagram: res.data.instagram })
    .eq('id', id);
  if (error) return { error: error.message };
  revalidatePath('/panel/blog');
  revalidatePath(`/panel/blog/${id}`);
  return { ok: true };
}

export async function updateBlogPost(id: string, data: Record<string, unknown>) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  const { error } = await db.from('blog_posts').update(data).eq('id', id);
  if (error) return { error: error.message };
  revalidatePath('/panel/blog');
  revalidatePath(`/panel/blog/${id}`);
  return { ok: true };
}

export async function publishBlogPost(id: string, publish: boolean) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  const { data: post } = await db.from('blog_posts').select('slug, title').eq('id', id).maybeSingle();
  if (publish && (!post?.slug)) return { error: 'Yayınlamadan önce AI ile içerik üret' };
  const { error } = await db
    .from('blog_posts')
    .update({ status: publish ? 'published' : 'draft', published_at: publish ? new Date().toISOString() : null })
    .eq('id', id);
  if (error) return { error: error.message };
  revalidatePath('/panel/blog');
  revalidatePath(`/panel/blog/${id}`);
  return { ok: true };
}

export async function deleteBlogPost(id: string) {
  const { role } = await getUserRole();
  if (role !== 'admin') return { error: 'Yetkisiz' };
  const db = createAdminClient();
  const { data: post } = await db.from('blog_posts').select('media').eq('id', id).maybeSingle();
  await db.from('blog_posts').delete().eq('id', id);
  const media = (post?.media as unknown as { key: string }[]) ?? [];
  if (media.length) {
    const { deleteObject } = await import('@/lib/r2');
    for (const m of media) if (m.key) await deleteObject(m.key);
  }
  revalidatePath('/panel/blog');
  return { ok: true };
}
