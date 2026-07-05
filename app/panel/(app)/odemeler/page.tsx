import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createAdminClient, getUserRole } from '@/lib/supabase-server';
import { serviceCommission } from '@/lib/commission';

type SearchParams = { status?: string };

const KIND_LABEL: Record<string, string> = {
  package: 'Paket', camp: 'Kamp', rental: 'Kiralama', lesson: 'Ders', other: 'Diğer',
};

export default async function OdemelerPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { role } = await getUserRole();
  if (role !== 'admin') redirect('/panel');

  const { status } = await searchParams;

  const db = createAdminClient();
  const [{ data: rows }, { data: profs }] = await Promise.all([
    db
      .from('student_services')
      .select('id, kind, name, total_eur, student_id, instructor_id, commission_pct, students(name), payments(amount_eur)')
      .order('created_at', { ascending: false })
      .limit(1000),
    db.from('profiles').select('id, name'),
  ]);
  const nameById = new Map<string, string>();
  (profs ?? []).forEach((p) => nameById.set(String(p.id), String(p.name ?? '—')));

  const services = (rows ?? []).map((r) => {
    const total = Number(r.total_eur ?? 0);
    const paid = ((r.payments as unknown as { amount_eur: number | null }[]) ?? []).reduce(
      (s, p) => s + Number(p.amount_eur ?? 0),
      0
    );
    const commissionPct = Number(r.commission_pct ?? 0);
    const instructorId = r.instructor_id ? String(r.instructor_id) : '';
    return {
      id: String(r.id),
      studentId: String(r.student_id ?? ''),
      studentName: (r.students as unknown as { name?: string } | null)?.name ?? '—',
      kind: String(r.kind ?? 'other'),
      name: String(r.name ?? '—'),
      total,
      paid,
      remaining: total - paid,
      instructorName: instructorId ? nameById.get(instructorId) ?? '—' : null,
      commissionPct,
      commission: serviceCommission({ paid, commissionPct }),
    };
  });

  const filtered = services.filter((s) =>
    status === 'open' ? s.remaining > 0 : status === 'closed' ? s.remaining <= 0 : true
  );

  const totalAll = services.reduce((s, r) => s + r.total, 0);
  const paidAll = services.reduce((s, r) => s + r.paid, 0);
  const dueAll = totalAll - paidAll;
  const commissionAll = services.reduce((s, r) => s + r.commission, 0);

  return (
    <div className="p-4 md:p-8 space-y-6">
      <header>
        <p className="text-xs uppercase tracking-wider text-[#14b8cf] font-bold">Ödemeler</p>
        <h1 className="text-2xl font-bold text-[#07283b]">Hizmet & Ödeme Takibi</h1>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card label="Toplam Bedel" value={`${totalAll.toFixed(0)} €`} color="text-[#07283b]" />
        <Card label="Tahsil Edilen" value={`${paidAll.toFixed(0)} €`} color="text-green-700" />
        <Card label="Kalan" value={`${dueAll.toFixed(0)} €`} color="text-yellow-700" />
        <Card label="Toplam Hakediş" value={`${commissionAll.toFixed(0)} €`} color="text-[#0b6b7a]" />
      </div>

      <div className="flex gap-2 text-sm">
        <Filter href="/panel/odemeler" label="Tümü" active={!status} />
        <Filter href="/panel/odemeler?status=open" label="Bakiyeli" active={status === 'open'} />
        <Filter href="/panel/odemeler?status=closed" label="Kapandı" active={status === 'closed'} />
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#eef1f4] text-[#8497a1] text-xs uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3 text-left">Öğrenci</th>
              <th className="px-4 py-3 text-left">Hizmet</th>
              <th className="px-4 py-3 text-right">Toplam</th>
              <th className="px-4 py-3 text-right">Ödenen</th>
              <th className="px-4 py-3 text-right">Kalan</th>
              <th className="px-4 py-3 text-right">Hakediş</th>
              <th className="px-4 py-3 text-left">Durum</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e4e9ee]">
            {filtered.map((r) => (
              <tr key={r.id} className="hover:bg-[#f5f7f9]">
                <td className="px-4 py-3 font-medium text-[#07283b]">
                  <Link href={`/panel/ogrenciler/${r.studentId}`} className="hover:text-[#14b8cf]">{r.studentName}</Link>
                </td>
                <td className="px-4 py-3 text-[#3a5563]">
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#eef1f4] text-[#3a5563] mr-1.5">
                    {KIND_LABEL[r.kind] ?? r.kind}
                  </span>
                  {r.name}
                </td>
                <td className="px-4 py-3 text-right text-[#07283b]">{r.total}€</td>
                <td className="px-4 py-3 text-right text-green-700">{r.paid}€</td>
                <td className="px-4 py-3 text-right font-semibold text-[#07283b]">{r.remaining}€</td>
                <td className="px-4 py-3 text-right">
                  {r.commissionPct > 0 && r.instructorName ? (
                    <span className="text-[#0b6b7a] font-semibold">
                      {r.commission}€
                      <span className="block text-[10px] font-normal text-[#8497a1]">%{r.commissionPct} · {r.instructorName}</span>
                    </span>
                  ) : (
                    <span className="text-[#c3ccd2]">—</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {r.remaining <= 0 ? (
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">Kapandı</span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">Bakiye</span>
                  )}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-6 py-8 text-center text-[#8497a1]">Kayıt yok.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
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

function Filter({ href, label, active }: { href: string; label: string; active: boolean }) {
  return (
    <a
      href={href}
      className={`px-3 py-1.5 rounded-full text-xs font-bold ${
        active ? 'bg-[#14b8cf] text-[#062131]' : 'bg-white text-[#3a5563] border border-[#e4e9ee]'
      }`}
    >
      {label}
    </a>
  );
}
