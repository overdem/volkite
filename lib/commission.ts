// Volkite · Hoca hakediş (komisyon) hesabı — saf fonksiyonlar (Supabase'siz).
// Tahakkuk tabanı: tahsil edilen (paid) üzerinden. Oran hizmet başına (commission_pct).

/** İki ondalığa yuvarla (kuruş hassasiyeti). */
function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export type CommissionService = {
  /** Bu hizmet için tahsil edilen toplam (Σ payments.amount_eur). */
  paid: number;
  /** Hizmete özel komisyon oranı (%). 0 → hakediş yok. */
  commissionPct: number;
};

/** Tek bir hizmetin hakedişi: tahsilat × oran / 100. pct=0 → 0. */
export function serviceCommission({ paid, commissionPct }: CommissionService): number {
  const p = Number(paid) || 0;
  const pct = Number(commissionPct) || 0;
  if (pct <= 0 || p <= 0) return 0;
  return round2((p * pct) / 100);
}

export type InstructorEarnings = {
  /** Toplam kazanılan hakediş (tüm hizmetlerin toplamı). */
  earned: number;
  /** Hoca'ya ödenen toplam (settlement). */
  paid: number;
  /** Kalan hakediş (kazanılan − ödenen), asla < 0 gösterilmez. */
  remaining: number;
};

/**
 * Bir hocanın toplam hakedişi.
 * @param services  Hocaya ait hizmetlerin { paid, commissionPct } listesi
 * @param payouts   Hocaya yapılan ödeme tutarları (amount_eur listesi)
 */
export function instructorEarnings(
  services: CommissionService[],
  payouts: number[]
): InstructorEarnings {
  const earned = round2(services.reduce((sum, s) => sum + serviceCommission(s), 0));
  const paid = round2(payouts.reduce((sum, a) => sum + (Number(a) || 0), 0));
  const remaining = round2(Math.max(0, earned - paid));
  return { earned, paid, remaining };
}
