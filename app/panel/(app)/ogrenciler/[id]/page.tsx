import { notFound } from 'next/navigation';
import { createAdminClient, getUserRole } from '@/lib/supabase-server';
import { levelLabel, levelShort, levelColor } from '@/lib/level';
import StudentTabs from './StudentTabs';

async function getStudent(id: string) {
  const db = createAdminClient();
  const [student, lessons, servicesRes, catalogRes, mediaRes, sessionsRes, instructorsRes] = await Promise.all([
    db.from('students').select('*').eq('id', id).single(),
    db.from('lesson_progress').select('*').eq('student_id', id).order('lesson_no'),
    db
      .from('student_services')
      .select('*, payments(id, amount_eur, method, paid_at, notes)')
      .eq('student_id', id)
      .order('created_at'),
    db.from('service_catalog').select('*').eq('active', true).order('sort'),
    db.from('student_media').select('*').eq('student_id', id).order('created_at', { ascending: false }),
    db.from('sessions').select('*').eq('student_id', id).order('scheduled_at'),
    db.from('profiles').select('id, name, commission_pct').eq('active', true).order('name'),
  ]);
  return {
    student: student.data,
    lessons: lessons.data ?? [],
    services: servicesRes.data ?? [],
    catalog: catalogRes.data ?? [],
    media: mediaRes.data ?? [],
    sessions: sessionsRes.data ?? [],
    instructors: instructorsRes.data ?? [],
  };
}

export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [data, { role }] = await Promise.all([getStudent(id), getUserRole()]);
  if (!data.student) notFound();
  const isAdmin = role === 'admin';

  return (
    <div className="p-4 md:p-8">
      <div className="mb-6 flex items-center gap-3 flex-wrap">
        <span className={`text-xs font-bold px-2 py-1 rounded ${levelColor(data.student.level as string | null)}`}>
          {levelShort(data.student.level as string | null)}
        </span>
        <h1 className="text-2xl font-bold text-[#07283b]">{data.student.name as string}</h1>
        <p className="text-sm text-[#8497a1]">
          {levelLabel(data.student.level as string | null)} &middot; {(data.student.contact as string | null) ?? '—'}
        </p>
      </div>

      <StudentTabs studentId={id} data={data} isAdmin={isAdmin} />

    </div>
  );
}
