import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createAdminClient, getUserRole } from '@/lib/supabase-server';
import { serviceCommission, instructorEarnings } from '@/lib/commission';
import { AddPayoutForm, DeletePayoutButton } from './PayoutControls';

const KIND_LABEL: Record<string, string> = {
  package: 'Paket', camp: 'Kamp', rental: 'Kiralama', lesson: 'Ders', other: 'Diğer',
};

type ServiceLine = {
  id: string;
  studentId: string;
  studentName: string;
  name: string;
  kind: string;
  paid: number;
  commissionPct: number;
  commission: number;
};
type Payout = { id: string; amountEur: number; note: string | null; paidAt: string | null };
type InstructorBlock = {
  id: string;
  name: string;
  earned: number;
  paid: number;
  remaining: number;
  lines: ServiceLine[];
  payouts: Payout[];
};

export default async function HakedisPage() {
  const { role, userId } = await getUserRole();
  if (!userId || (role !== 'admin' && role !== 'instructor')) redirect('/panel');
  const isAdmin = role === 'admin';

  const db = createAdminClient();

  // Hizmetler (admin: tümü, hoca: yalnız kendi instructor_id'si)
  let svcQuery = db
    .from('student_services')
    .select('id, kind, name, student_id, instructor_id, commission_pct, students(name), payments(amount_eur)')
    .not('instructor_id', 'is', null)
    .limit(2000);
  if (!isAdmin) svcQuery = svcQuery.eq('instructor_id', userId);

  let payoutQuery = db
    .from('instructor_payouts')
    .select('id, instructor_id, amount_eur, note, paid_at')
    .order('paid_at', { ascending: false });
  if (!isAdmin) payoutQuery = payoutQuery.eq('instructor_id', userId);

  const [{ data: svcRows }, { data: payoutRows }, { data: profs }] = await Promise.all([
    svcQuery,
    payoutQuery,
    db.from('profiles').select('id, name, role, active').order('name'),
  ]);

  const nameById = new Map<string, string>();
  (profs ?? []).forEach((p) => nameById.set(String(p.id), String(p.name ?? '—')));

  // Hizmetleri hocaya göre grupla
  const linesByInstr = new Map<string, ServiceLine[]>();
  (svcRows ?? []).forEach((r) => {
    const instrId = String(r.instructor_id ?? '');
    if (!instrId) return;
    const paid = ((r.payments as unknown as { amount_eur: number | null }[]) ?? []).reduce(
      (s, p) => s + Number(p.amount_eur ?? 0), 0
    );
    const commissionPct = Number(r.commission_pct ?? 0);
    const line: ServiceLine = {
      id: String(r.id),
      studentId: String(r.student_id ?? ''),
      studentName: (r.students as unknown as { name?: string } | null)?.name ?? '—',
      name: String(r.name ?? '—'),
      kind: String(r.kind ?? 'other'),
      paid,
      commissionPct,
      commission: serviceCommission({ paid, commissionPct }),
    };
    (linesByInstr.get(instrId) ?? linesByInstr.set(instrId, []).get(instrId)!).push(line);
  });

  // Ödemeleri hocaya göre grupla
  const payoutsByInstr = new Map<string, Payout[]>();
  (payoutRows ?? []).forEach((p) => {
    const instrId = String(p.instructor_id ?? '');
    if (!instrId) return;
    const item: Payout = {
      id: String(p.id),
      amountEur: Number(p.amount_eur ?? 0),
      note: (p.note as string | null) ?? null,
      paidAt: (p.paid_at as string | null) ?? null,
    };
    (payoutsByInstr.get(instrId) ?? payoutsByInstr.set(instrId, []).get(instrId)!).push(item);
  });

  // Hangi hocalar için blok oluşturulacak?
  const instructorIds = isAdmin
    ? Array.from(new Set([...linesByInstr.keys(), ...payoutsByInstr.keys()]))
    : [userId];

  const blocks: InstructorBlock[] = instructorIds.map((id) => {
    const lines = linesByInstr.get(id) ?? [];
    const payouts = payoutsByInstr.get(id) ?? [];
    const { earned, paid, remaining } = instructorEarnings(
      lines.map((l) => ({ paid: l.paid, commissionPct: l.commissionPct })),
      payouts.map((p) => p.amountEur)
    );
    return { id, name: nameById.get(id) ?? '—', earned, paid, remaining, lines, payouts };
  }).sort((a, b) => b.remaining - a.remaining);

  const totalEarned = blocks.reduce((s, b) => s + b.earned, 0);
  const totalPaid = blocks.reduce((s, b) => s + b.paid, 0);
  const totalRemaining = blocks.reduce((s, b) => s + b.remaining, 0);

  const payoutTargets = (profs ?? [])
    .filter((p) => p.active !== false)
    .map((p) => ({ id: String(p.id), name: String(p.name ?? '—') }));

  return (
    <div className="p-4 md:p-8 space-y-6">
      <header>
        <p className="text-xs uppercase tracking-wider text-[#14b8cf] font-bold">Hakediş</p>
        <h1 className="text-2xl font-bold text-[#07283b]">{isAdmin ? 'Hoca Hakedişleri' : 'Hakedişim'}</h1>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card label="Kazanılan" value={`${totalEarned.toFixed(0)} €`} color="text-[#0b6b7a]" />
        <Card label="Ödenen" value={`${totalPaid.toFixed(0)} €`} color="text-green-700" />
        <Card label="Kalan" value={`${totalRemaining.toFixed(0)} €`} color="text-yellow-700" />
      </div>

      {isAdmin && <AddPayoutForm instructors={payoutTargets} />}

      {blocks.length === 0 && (
        <div className="bg-white rounded-2xl p-8 text-center text-[#8497a1] text-sm shadow-sm">
          Henüz hakediş kaydı yok. Hizmetlere hoca + komisyon oranı atandığında ve tahsilat girildiğinde burada görünür.
        </div>
      )}

      {blocks.map((b) => (
        <section key={b.id} className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="font-bold text-[#07283b]">{b.name}</h2>
            <div className="flex gap-4 text-sm">
              <span className="text-[#0b6b7a] font-semibold">Kazanılan {b.earned}€</span>
              <span className="text-green-700 font-semibold">Ödenen {b.paid}€</span>
              <span className={`font-semibold ${b.remaining > 0 ? 'text-yellow-700' : 'text-[#8497a1]'}`}>Kalan {b.remaining}€</span>
            </div>
          </div>

          {/* Hizmet bazlı hakediş kalemleri */}
          {b.lines.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-[#8497a1] text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-2 py-2 text-left">Öğrenci</th>
                    <th className="px-2 py-2 text-left">Hizmet</th>
                    <th className="px-2 py-2 text-right">Tahsilat</th>
                    <th className="px-2 py-2 text-right">Oran</th>
                    <th className="px-2 py-2 text-right">Hakediş</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1f4]">
                  {b.lines.map((l) => (
                    <tr key={l.id}>
                      <td className="px-2 py-2">
                        <Link href={`/panel/ogrenciler/${l.studentId}`} className="text-[#07283b] hover:text-[#14b8cf]">{l.studentName}</Link>
                      </td>
                      <td className="px-2 py-2 text-[#3a5563]">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#eef1f4] text-[#3a5563] mr-1.5">{KIND_LABEL[l.kind] ?? l.kind}</span>
                        {l.name}
                      </td>
                      <td className="px-2 py-2 text-right text-green-700">{l.paid}€</td>
                      <td className="px-2 py-2 text-right text-[#8497a1]">%{l.commissionPct}</td>
                      <td className="px-2 py-2 text-right font-semibold text-[#0b6b7a]">{l.commission}€</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-[#8497a1]">Bu hocaya ait hakediş kalemi yok.</p>
          )}

          {/* Ödeme geçmişi */}
          {b.payouts.length > 0 && (
            <div>
              <h3 className="text-xs uppercase tracking-wider text-[#8497a1] font-bold mb-2">Ödeme Geçmişi</h3>
              <ul className="space-y-1">
                {b.payouts.map((p) => (
                  <li key={p.id} className="flex items-center justify-between text-sm bg-[#f5f7f9] rounded-lg px-3 py-1.5">
                    <span className="text-[#3a5563]">
                      <span className="font-semibold text-green-700">{p.amountEur}€</span>
                      {p.paidAt ? ` · ${new Date(p.paidAt).toLocaleDateString('tr-TR')}` : ''}
                      {p.note ? ` · ${p.note}` : ''}
                    </span>
                    {isAdmin && <DeletePayoutButton id={p.id} />}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

function Card({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm">
      <p className="text-xs text-[#8497a1] uppercase tracking-wider mb-1">{label}</p>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
    </div>
  );
}
