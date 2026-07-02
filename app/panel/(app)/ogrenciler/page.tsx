import Link from 'next/link';
import { createAdminClient, getUserRole } from '@/lib/supabase-server';
import { levelLabel, levelShort, levelColor } from '@/lib/level';
import NewStudentForm from './NewStudentForm';
import StudentsTable from './StudentsTable';

const STATUS_LABEL: Record<string, string> = {
  prospect: 'Aday',
  active: 'Aktif',
  completed: 'Tamamladı',
};
const STATUS_COLOR: Record<string, string> = {
  prospect: 'bg-gray-100 text-gray-600',
  active: 'bg-green-100 text-green-800',
  completed: 'bg-blue-100 text-blue-800',
};

export default async function OgrencilerPage() {
  const { role, userId } = await getUserRole();
  const isInstructor = role === 'instructor';

  const db = createAdminClient();
  let q = db
    .from('students')
    .select('id, name, contact, level, status, created_at, language, assigned_instructor')
    .order('created_at', { ascending: false });
  if (isInstructor && userId) q = q.eq('assigned_instructor', userId);
  const { data } = await q;
  const students = data ?? [];

  // Hocalar listesi (admin atama için)
  const { data: instructors } = role === 'admin'
    ? await db.from('profiles').select('id, name').eq('active', true).order('name')
    : { data: [] };

  if (isInstructor) {
    // Mobile-first list
    return (
      <div className="p-4 space-y-4">
        <header className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-[#14b8cf] font-bold">Öğrencilerim</p>
            <p className="text-sm text-[#8497a1]">{students.length} kayıt</p>
          </div>
        </header>

        <NewStudentForm
          isInstructor
          instructors={[]}
          selfId={userId ?? ''}
        />

        <ul className="space-y-2">
          {students.map((s) => (
            <li key={String(s.id)}>
              <Link
                href={`/panel/ogrenciler/${String(s.id)}`}
                className="block bg-white rounded-2xl p-4 shadow-sm active:opacity-70"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${levelColor(String(s.level ?? ''))}`}>
                      {levelShort(String(s.level ?? ''))}
                    </span>
                    <h3 className="font-bold text-[#07283b]">{String(s.name)}</h3>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLOR[String(s.status)] ?? ''}`}>
                    {STATUS_LABEL[String(s.status)] ?? String(s.status)}
                  </span>
                </div>
                <p className="text-xs text-[#3a5563] mt-0.5">
                  {levelLabel(String(s.level ?? ''))} · {String(s.contact ?? '—')}
                </p>
              </Link>
            </li>
          ))}
          {students.length === 0 && (
            <li className="bg-white rounded-2xl p-6 text-center text-[#8497a1] text-sm">
              Henüz size atanmış öğrenci yok.
            </li>
          )}
        </ul>
      </div>
    );
  }

  // Admin: arama + hoca/seviye filtreli tablo
  return (
    <div className="p-4 md:p-8 space-y-6">
      <h1 className="text-2xl font-bold text-[#07283b]">Öğrenciler</h1>

      <NewStudentForm
        isInstructor={false}
        instructors={(instructors ?? []).map((p) => ({ id: String(p.id), name: String(p.name ?? '—') }))}
        selfId={userId ?? ''}
      />

      <StudentsTable
        students={students.map((s) => ({
          id: String(s.id),
          name: String(s.name),
          contact: (s.contact as string | null) ?? null,
          level: (s.level as string | null) ?? null,
          status: String(s.status),
          assignedInstructor: s.assigned_instructor ? String(s.assigned_instructor) : null,
        }))}
        instructors={(instructors ?? []).map((p) => ({ id: String(p.id), name: String(p.name ?? '—') }))}
      />
    </div>
  );
}
