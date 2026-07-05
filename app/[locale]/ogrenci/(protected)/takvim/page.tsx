import { createAuthClient, createAdminClient } from '@/lib/supabase-server';

type SessionRow = {
  id: string;
  scheduled_at: string;
  duration_hours: number | null;
  status: string;
  wind_kn: number | null;
  note: string | null;
  profiles: { name: string | null } | null;
};

async function getStudentSessions(email: string) {
  const db = createAdminClient();
  const { data: student } = await db.from('students').select('id').eq('email', email).maybeSingle();
  if (!student) return null;

  const { data } = await db
    .from('sessions')
    .select('id, scheduled_at, duration_hours, status, wind_kn, note, profiles:profiles!sessions_instructor_id_fkey(name)')
    .eq('student_id', student.id)
    .in('status', ['planned', 'done'])
    .order('scheduled_at');

  return (data ?? []) as unknown as SessionRow[];
}

const DAY_FMT: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Istanbul' };
const TIME_FMT: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' };

function dayKey(iso: string): string {
  // Istanbul gününe göre gruplama anahtarı
  return new Date(iso).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' });
}

export default async function OgrenciTakvimPage() {
  const auth = await createAuthClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user?.email) return null;

  const sessions = await getStudentSessions(user.email);
  if (!sessions) {
    return (
      <div className="text-center py-16 text-[#8497a1]">
        <p className="text-lg">Öğrenci kaydın bulunamadı.</p>
      </div>
    );
  }

  const now = new Date().getTime();
  // Yaklaşan seanslar önce (kronolojik), sonra geçmiş (yeniden eskiye)
  const upcoming = sessions.filter((s) => new Date(s.scheduled_at).getTime() >= now);
  const past = sessions.filter((s) => new Date(s.scheduled_at).getTime() < now).reverse();

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#07283b]">Takvimim</h1>
        <p className="text-sm text-[#8497a1] mt-1">Planlanan ve tamamlanan derslerin</p>
      </div>

      {sessions.length === 0 && (
        <div className="bg-white rounded-2xl p-12 text-center text-[#8497a1] shadow-sm">
          <p className="text-lg mb-2">Henüz planlanmış ders yok</p>
          <p className="text-sm">Hocan ders planladığında burada görünecek 🗓️</p>
        </div>
      )}

      {upcoming.length > 0 && (
        <Section title="Yaklaşan" sessions={upcoming} highlight />
      )}
      {past.length > 0 && (
        <Section title="Geçmiş" sessions={past} />
      )}
    </div>
  );
}

function Section({ title, sessions, highlight }: { title: string; sessions: SessionRow[]; highlight?: boolean }) {
  // Güne göre grupla
  const groups: { key: string; label: string; items: SessionRow[] }[] = [];
  for (const s of sessions) {
    const k = dayKey(s.scheduled_at);
    let g = groups.find((x) => x.key === k);
    if (!g) {
      g = { key: k, label: new Date(s.scheduled_at).toLocaleDateString('tr-TR', DAY_FMT), items: [] };
      groups.push(g);
    }
    g.items.push(s);
  }

  return (
    <div className="mb-8">
      <h2 className="text-sm font-bold text-[#3a5563] uppercase tracking-wider mb-3">{title}</h2>
      <div className="space-y-4">
        {groups.map((g) => (
          <div key={g.key}>
            <p className="text-xs font-semibold text-[#8497a1] mb-2">{g.label}</p>
            <div className="space-y-2">
              {g.items.map((s) => {
                const isDone = s.status === 'done';
                const time = new Date(s.scheduled_at).toLocaleTimeString('tr-TR', TIME_FMT);
                return (
                  <div
                    key={s.id}
                    className={`bg-white rounded-xl shadow-sm p-4 flex items-center justify-between border-l-4 ${
                      isDone ? 'border-[#14b8cf]' : highlight ? 'border-yellow-300' : 'border-[#e4e9ee]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#07283b]">
                        {time} · {s.duration_hours ?? 1.5} saat
                      </div>
                      <div className="text-xs text-[#8497a1]">
                        {isDone ? 'Yapıldı' : 'Planlandı'}
                        {s.profiles?.name ? ` · Hoca: ${s.profiles.name}` : ''}
                        {isDone && s.wind_kn ? ` · ${s.wind_kn}kn` : ''}
                        {s.note ? ` · ${s.note}` : ''}
                      </div>
                    </div>
                    <span className="text-lg shrink-0">{isDone ? '✅' : '📅'}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
