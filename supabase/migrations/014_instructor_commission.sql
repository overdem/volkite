-- Volkite · Hoca hakediş (komisyon) sistemi
-- Hoca, ders verdiği öğrenciye satılan hizmetten yüzde olarak hakediş kazanır.
-- Kredi bağı: hizmet başına instructor_id (fiilen veren hoca).
-- Tahakkuk: tahsil edilen (payments.amount_eur) üzerinden.
-- Oran: hizmet başına commission_pct (0 = hakediş yok).
-- Settlement: instructor_payouts (hoca'ya yapılan ödemeler).

-- ─── profiles: hocanın varsayılan komisyon oranı (admin belirler) ────────────
alter table profiles add column if not exists commission_pct numeric default 0;

-- ─── student_services: hakediş hocası + hizmet oranı ─────────────────────────
alter table student_services add column if not exists instructor_id uuid references profiles(id);
alter table student_services add column if not exists commission_pct numeric default 0;
create index if not exists idx_student_services_instructor on student_services(instructor_id);

-- ─── instructor_payouts (settlement: hoca'ya yapılan hakediş ödemeleri) ───────
create table if not exists instructor_payouts (
  id            uuid primary key default gen_random_uuid(),
  instructor_id uuid references profiles(id) on delete cascade,
  amount_eur    numeric not null,
  note          text,
  paid_at       timestamptz default now(),
  created_by    uuid references profiles(id),
  created_at    timestamptz default now()
);
create index if not exists idx_instructor_payouts_instructor on instructor_payouts(instructor_id);

alter table instructor_payouts enable row level security;
-- Admin tümünü yönetir; hoca yalnız kendi ödemelerini okur.
drop policy if exists "payouts: admin all"   on instructor_payouts;
drop policy if exists "payouts: self read"   on instructor_payouts;
create policy "payouts: admin all" on instructor_payouts
  for all using (is_admin()) with check (is_admin());
create policy "payouts: self read" on instructor_payouts
  for select using (instructor_id = auth.uid());
