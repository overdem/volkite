import { createAuthClient, createAdminClient } from '@/lib/supabase-server';

const KIND_LABEL: Record<string, string> = {
  package: 'Paket', camp: 'Kamp', rental: 'Kiralama', lesson: 'Ders', other: 'Diğer',
};
const KIND_COLOR: Record<string, string> = {
  package: 'bg-[#14b8cf]/15 text-[#0b6b7a]',
  camp: 'bg-orange-100 text-orange-700',
  rental: 'bg-purple-100 text-purple-700',
  lesson: 'bg-green-100 text-green-700',
  other: 'bg-gray-100 text-gray-600',
};
const METHOD_LABEL: Record<string, string> = { cash: 'Nakit', card: 'Kart', transfer: 'Havale' };

type Payment = { amount_eur: number | null; method: string | null; paid_at: string | null };
type ServiceRow = {
  id: string;
  kind: string;
  name: string;
  qty: number | null;
  unit_price_eur: number | null;
  total_eur: number | null;
  payments: Payment[];
};

async function getStudentServices(email: string) {
  const db = createAdminClient();
  const { data: student } = await db.from('students').select('id').eq('email', email).maybeSingle();
  if (!student) return null;

  // Öğrenci yalnız hizmet + ödeme görür — komisyon/hakediş alanları SEÇİLMEZ.
  const { data } = await db
    .from('student_services')
    .select('id, kind, name, qty, unit_price_eur, total_eur, payments(amount_eur, method, paid_at)')
    .eq('student_id', student.id)
    .order('created_at', { ascending: false });

  return (data ?? []) as unknown as ServiceRow[];
}

function servicePaid(s: ServiceRow): number {
  return (s.payments ?? []).reduce((sum, p) => sum + Number(p.amount_eur ?? 0), 0);
}

export default async function HizmetlerimPage() {
  const auth = await createAuthClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user?.email) return null;

  const services = await getStudentServices(user.email);

  if (!services) {
    return (
      <div className="text-center py-16 text-[#8497a1]">
        <p className="text-lg">Öğrenci kaydın bulunamadı.</p>
      </div>
    );
  }

  const total = services.reduce((s, sv) => s + Number(sv.total_eur ?? 0), 0);
  const paid = services.reduce((s, sv) => s + servicePaid(sv), 0);
  const remaining = total - paid;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#07283b]">Hizmetlerim & Ödemelerim</h1>
        <p className="text-sm text-[#8497a1] mt-1">Aldığın hizmetler ve ödeme durumun</p>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-6">
        <SummaryCard label="Toplam" value={`${total}€`} color="text-[#07283b]" />
        <SummaryCard label="Ödenen" value={`${paid}€`} color="text-green-700" />
        <SummaryCard label="Kalan" value={`${remaining}€`} color={remaining > 0 ? 'text-yellow-700' : 'text-[#8497a1]'} />
      </div>

      {services.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center text-[#8497a1] shadow-sm">
          <p className="text-lg mb-2">Henüz hizmet kaydın yok</p>
          <p className="text-sm">Paket/ders eklendiğinde burada görünür.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {services.map((sv) => {
            const sPaid = servicePaid(sv);
            const sTotal = Number(sv.total_eur ?? 0);
            const sRemaining = sTotal - sPaid;
            const pct = sTotal > 0 ? Math.min(100, Math.round((sPaid / sTotal) * 100)) : sPaid > 0 ? 100 : 0;
            const payments = [...(sv.payments ?? [])].sort((a, b) => (b.paid_at ?? '').localeCompare(a.paid_at ?? ''));
            return (
              <div key={sv.id} className="bg-white rounded-2xl shadow-sm p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${KIND_COLOR[sv.kind] ?? KIND_COLOR.other}`}>
                        {KIND_LABEL[sv.kind] ?? sv.kind}
                      </span>
                      <span className="font-bold text-[#07283b] text-sm">{sv.name}</span>
                    </div>
                    <div className="text-xs text-[#8497a1] mt-0.5">{sv.qty ?? 1} × {sv.unit_price_eur ?? 0}€</div>
                  </div>
                  <div className="text-sm font-bold text-[#07283b] shrink-0">{sTotal}€</div>
                </div>

                <div>
                  <div className="h-2 bg-[#eef1f4] rounded-full overflow-hidden">
                    <div className={`h-full ${sRemaining <= 0 ? 'bg-green-500' : 'bg-[#14b8cf]'}`} style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex justify-between text-xs mt-1">
                    <span className="text-green-700 font-semibold">{sPaid}€ ödendi</span>
                    <span className={sRemaining > 0 ? 'text-yellow-700 font-semibold' : 'text-[#8497a1]'}>
                      {sRemaining > 0 ? `${sRemaining}€ kalan` : 'Tamamlandı ✓'}
                    </span>
                  </div>
                </div>

                {payments.length > 0 && (
                  <ul className="space-y-1 border-t border-[#eef1f4] pt-2">
                    {payments.map((p, i) => (
                      <li key={i} className="flex items-center justify-between text-xs text-[#3a5563]">
                        <span>
                          {p.paid_at ? new Date(p.paid_at).toLocaleDateString('tr-TR') : '—'}
                          {' · '}{METHOD_LABEL[p.method ?? 'cash'] ?? p.method}
                        </span>
                        <span className="font-semibold text-green-700">{p.amount_eur}€</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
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
