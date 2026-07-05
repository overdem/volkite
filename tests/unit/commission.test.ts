import { describe, it, expect } from 'vitest';
import { serviceCommission, instructorEarnings } from '@/lib/commission';

describe('serviceCommission', () => {
  it('oran 0 ise hakediş yok', () => {
    expect(serviceCommission({ paid: 700, commissionPct: 0 })).toBe(0);
  });

  it('tahsilat 0 ise hakediş yok', () => {
    expect(serviceCommission({ paid: 0, commissionPct: 20 })).toBe(0);
  });

  it('%20 & 350€ tahsilat → 70€', () => {
    expect(serviceCommission({ paid: 350, commissionPct: 20 })).toBe(70);
  });

  it('iki ondalığa yuvarlar', () => {
    // 33.333... × 15% = 5.0 → 5; 100 × 12.5% = 12.5
    expect(serviceCommission({ paid: 100, commissionPct: 12.5 })).toBe(12.5);
    expect(serviceCommission({ paid: 33.33, commissionPct: 33 })).toBe(11);
  });

  it('negatif oran/tutar → 0', () => {
    expect(serviceCommission({ paid: -100, commissionPct: 20 })).toBe(0);
    expect(serviceCommission({ paid: 100, commissionPct: -5 })).toBe(0);
  });
});

describe('instructorEarnings', () => {
  it('kazanılan = hizmet hakedişleri toplamı', () => {
    const r = instructorEarnings(
      [
        { paid: 350, commissionPct: 20 }, // 70
        { paid: 80, commissionPct: 25 },  // 20
        { paid: 500, commissionPct: 0 },  // 0 (oran yok)
      ],
      []
    );
    expect(r.earned).toBe(90);
    expect(r.paid).toBe(0);
    expect(r.remaining).toBe(90);
  });

  it('kalan = kazanılan − ödenen', () => {
    const r = instructorEarnings([{ paid: 350, commissionPct: 20 }], [50]);
    expect(r.earned).toBe(70);
    expect(r.paid).toBe(50);
    expect(r.remaining).toBe(20);
  });

  it('fazla ödeme → kalan asla negatif değil', () => {
    const r = instructorEarnings([{ paid: 100, commissionPct: 20 }], [50, 50]);
    expect(r.earned).toBe(20);
    expect(r.paid).toBe(100);
    expect(r.remaining).toBe(0);
  });

  it('boş listeler → sıfır', () => {
    expect(instructorEarnings([], [])).toEqual({ earned: 0, paid: 0, remaining: 0 });
  });
});
