import { createAdminClient } from '@/lib/supabase-server';
import { fetchWind, fetchHourlyForecast, utcToIstanbulHourKey } from '@/lib/openmeteo';
import { scoreHour, type WindBand, type HourBucket } from '@/lib/wind';
import { levelShort, levelColor } from '@/lib/level';

const BUCKET_COLOR: Record<HourBucket, string> = {
  green:  'bg-green-100 text-green-800',
  yellow: 'bg-yellow-100 text-yellow-800',
  red:    'bg-red-100 text-red-700',
};

const DAY_LABELS: Record<number, string> = {
  0: 'Paz', 1: 'Pzt', 2: 'Sal', 3: 'Çar', 4: 'Per', 5: 'Cum', 6: 'Cmt',
};

type Item = { id: string; studentName: string; studentLevel: string | null; instructorName: string | null; status: string };
type HourGroup = { hour: string; windKn: number | null; dir: string | null; bucket: HourBucket | undefined; items: Item[] };
type WindHour = { hour: string; kn: number; dir: string; bucket: HourBucket | undefined };
type Day = { date: string; avgKn: number; dir: string | null; hours: HourGroup[]; windHours: WindHour[] };

// Veri yükleme — impure (Date) çağrılar component render'ında olmasın diye
// module-scope helper'a taşındı.
async function loadSchedule(instructorId?: string) {
  const db = createAdminClient();

  const todayIstanbul = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());

  // Önümüzdeki 3 İstanbul günü
  const base = new Date(todayIstanbul + 'T00:00:00Z');
  const dayList = [0, 1, 2].map((off) => new Date(base.getTime() + off * 86400000).toISOString().slice(0, 10));
  const daySet = new Set(dayList);

  // Geniş pencere çek, İstanbul gününe göre JS'de süz (zaman dilimi güvenli)
  const from = new Date(Date.now() - 18 * 3600 * 1000).toISOString();
  const to = new Date(Date.now() + (3 * 24 + 6) * 3600 * 1000).toISOString();

  let q = db
    .from('sessions')
    .select('id, instructor_id, scheduled_at, status, students(name, level)')
    .gte('scheduled_at', from)
    .lte('scheduled_at', to)
    .in('status', ['planned', 'done'])
    .order('scheduled_at');
  if (instructorId) q = q.eq('instructor_id', instructorId);

  const [{ data: rawSessions }, { data: profs }, { data: bands }, hourly, current] = await Promise.all([
    q,
    db.from('profiles').select('id, name').eq('active', true).in('role', ['admin', 'instructor']),
    db.from('wind_bands').select('*'),
    fetchHourlyForecast(),
    fetchWind(),
  ]);

  const nameById = new Map<string, string>((profs ?? []).map((p) => [String(p.id), String(p.name ?? '—')]));
  const capacity = Math.max(1, (profs ?? []).length);

  // Genel bant (saatlik pil rengi için)
  const bandVals: WindBand[] = (bands ?? []).map((b) => ({
    level: String(b.level),
    min_kn: Number(b.min_kn),
    max_kn: Number(b.max_kn),
    max_gust_kn: Number(b.max_gust_kn),
    ideal_kn: Number(b.ideal_kn),
    note_tr: null,
  }));
  const generalBand: WindBand | undefined = bandVals.length
    ? {
        level: 'general',
        min_kn: Math.min(...bandVals.map((b) => b.min_kn)),
        max_kn: Math.max(...bandVals.map((b) => b.max_kn)),
        max_gust_kn: Math.max(...bandVals.map((b) => b.max_gust_kn)),
        ideal_kn: Math.round(bandVals.reduce((s, b) => s + b.ideal_kn, 0) / bandVals.length),
        note_tr: null,
      }
    : undefined;

  const hourByKey = new Map(hourly.map((h) => [h.iso.slice(0, 13), h]));

  // Sessions'ı gün+saat'e grupla
  const byDayHour = new Map<string, Map<string, Item[]>>();
  (rawSessions ?? []).forEach((s) => {
    const key = utcToIstanbulHourKey(String(s.scheduled_at)); // "YYYY-MM-DDTHH"
    const date = key.slice(0, 10);
    if (!daySet.has(date)) return;
    const hourKey = key.slice(11); // "HH"
    const st = s.students as unknown as { name?: string; level?: string } | null;
    if (!byDayHour.has(date)) byDayHour.set(date, new Map());
    const hm = byDayHour.get(date)!;
    if (!hm.has(hourKey)) hm.set(hourKey, []);
    hm.get(hourKey)!.push({
      id: String(s.id),
      studentName: st?.name ?? '—',
      studentLevel: (st?.level as string | null) ?? null,
      instructorName: s.instructor_id ? (nameById.get(String(s.instructor_id)) ?? '—') : null,
      status: String(s.status),
    });
  });

  const days: Day[] = dayList.map((date) => {
    // Gün hava durumu özeti (08-20 ortalaması)
    const dayHours = hourly.filter((h) => h.date === date);
    const avgKn = dayHours.length
      ? Math.round(dayHours.reduce((s, h) => s + h.speed_kn, 0) / dayHours.length)
      : 0;
    const dir = dayHours.length ? dayHours[Math.floor(dayHours.length / 2)].dir : null;

    // Günün saatlik rüzgârı (hocalar bol saatleri buradan görür)
    const windHours: WindHour[] = dayHours
      .slice()
      .sort((a, b) => a.hour - b.hour)
      .map((h) => ({
        hour: String(h.hour).padStart(2, '0'),
        kn: h.speed_kn,
        dir: h.dir,
        bucket: generalBand ? scoreHour(h, generalBand) : undefined,
      }));

    const hm = byDayHour.get(date);
    const hours: HourGroup[] = hm
      ? Array.from(hm.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([hourKey, items]) => {
            const h = hourByKey.get(`${date}T${hourKey}`);
            return {
              hour: `${hourKey}:00`,
              windKn: h ? h.speed_kn : null,
              dir: h ? h.dir : null,
              bucket: h && generalBand ? scoreHour(h, generalBand) : undefined,
              items,
            };
          })
      : [];

    return { date, avgKn, dir, hours, windHours };
  });

  return { days, current, capacity };
}

// Önümüzdeki 3 günün programı — kim hangi saatte ders veriyor + hava durumu.
// instructorId verilirse yalnız o hocanın dersleri (hoca görünümü), yoksa tümü (admin).
export default async function TodaySchedule({ instructorId }: { instructorId?: string }) {
  const { days, current, capacity } = await loadSchedule(instructorId);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-[#14b8cf] font-bold">Program</p>
          <h2 className="font-semibold text-[#07283b]">Önümüzdeki 3 Gün</h2>
        </div>
        <div className="inline-flex items-center gap-2 bg-[#07283b] text-white px-3 py-1.5 rounded-full text-sm">
          <span className="w-2 h-2 rounded-full bg-green-400" />
          <span className="text-[#9fc0cf] text-xs">Şu an</span>
          <strong className="font-display text-[#14b8cf]">{current ? `${current.speed} kn` : '—'}</strong>
          {current && <span className="text-[#9fc0cf] text-xs">{current.dir}</span>}
        </div>
      </div>

      {days.map((day) => {
        const d = new Date(day.date + 'T12:00:00');
        return (
          <div key={day.date} className="bg-white rounded-2xl shadow-sm overflow-hidden">
            <div className="px-4 md:px-6 py-3 border-b border-[#e4e9ee] flex items-center justify-between gap-3">
              <div className="text-sm font-bold text-[#07283b]">
                {DAY_LABELS[d.getDay()]} {d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}
              </div>
              <span className="text-xs font-bold text-[#3a5563] bg-[#eef1f4] px-2 py-0.5 rounded-full whitespace-nowrap">
                ~{day.avgKn} kn{day.dir ? ` · ${day.dir}` : ''}
              </span>
            </div>

            {/* Günün rüzgâr saatleri — bol (yeşil) saatler öne çıkar */}
            {day.windHours.length > 0 && (
              <div className="px-4 md:px-6 py-2 border-b border-[#e4e9ee] flex gap-1 overflow-x-auto">
                {day.windHours.map((w) => (
                  <div
                    key={w.hour}
                    title={`${w.hour}:00 · ${w.kn} kn · ${w.dir}`}
                    className={`text-center rounded px-1.5 py-1 shrink-0 ${w.bucket ? BUCKET_COLOR[w.bucket] : 'bg-[#eef1f4] text-[#8497a1]'}`}
                  >
                    <div className="text-[9px] font-bold leading-tight">{w.hour}</div>
                    <div className="text-[11px] font-bold leading-tight">{w.kn}</div>
                  </div>
                ))}
              </div>
            )}

            {day.hours.length === 0 ? (
              <div className="px-6 py-4 text-center text-[#8497a1] text-sm">Planlı ders yok.</div>
            ) : (
              <ul className="divide-y divide-[#e4e9ee]">
                {day.hours.map((hg) => (
                  <li key={hg.hour} className="px-4 md:px-6 py-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-bold text-[#07283b] w-12 shrink-0">{hg.hour}</span>
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                          hg.bucket ? BUCKET_COLOR[hg.bucket] : 'bg-[#eef1f4] text-[#8497a1]'
                        }`}
                      >
                        {hg.windKn != null ? `${hg.windKn} kn${hg.dir ? ` · ${hg.dir}` : ''}` : '—'}
                      </span>
                      {!instructorId && (
                        <span className="ml-auto text-[10px] font-bold text-[#8497a1] shrink-0">
                          {hg.items.length}/{capacity}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 pl-[3.75rem]">
                      {hg.items.map((it) => (
                        <span
                          key={it.id}
                          className="text-xs font-bold text-[#062131] bg-[#eef1f4] px-2 py-1 rounded-full flex items-center gap-1.5"
                        >
                          <span className={`text-[9px] font-bold px-1 py-0 rounded ${levelColor(it.studentLevel)}`}>
                            {levelShort(it.studentLevel)}
                          </span>
                          {it.studentName}
                          {it.status === 'done' && ' ✓'}
                          {!instructorId && it.instructorName && (
                            <span className="text-[10px] text-[#8497a1] font-normal">· {it.instructorName}</span>
                          )}
                        </span>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </section>
  );
}
