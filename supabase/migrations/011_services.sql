-- Volkite · Hizmetler & kısmi ödeme takibi
-- Öğrenci "Ödemeler" akışı → "Hizmetler": global katalogdan seçilen hizmetler
-- öğrenciye eklenir; ödemeler bu hizmetlere kısmi olarak işlenir.

-- ─── service_catalog (global, admin tanımlı) ─────────────────────────────────
create table if not exists service_catalog (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null default 'other',   -- package|camp|rental|lesson|other
  name       text not null,
  price_eur  numeric not null default 0,
  unit       text,                             -- 'paket'|'saat'|'gün'|'gece' (opsiyonel)
  active     boolean default true,
  sort       int default 0,
  created_at timestamptz default now()
);
alter table service_catalog enable row level security;
drop policy if exists "staff read catalog"  on service_catalog;
drop policy if exists "staff write catalog" on service_catalog;
create policy "staff read catalog"  on service_catalog for select using (auth.role() = 'authenticated');
create policy "staff write catalog" on service_catalog for all    using (auth.role() = 'authenticated');

-- ─── student_services (öğrenciye eklenen hizmet) ─────────────────────────────
create table if not exists student_services (
  id             uuid primary key default gen_random_uuid(),
  student_id     uuid references students(id) on delete cascade,
  catalog_id     uuid references service_catalog(id) on delete set null,
  kind           text not null default 'other',
  name           text not null,
  qty            numeric default 1,
  unit_price_eur numeric default 0,
  total_eur      numeric not null default 0,
  notes          text,
  created_at     timestamptz default now()
);
alter table student_services enable row level security;
drop policy if exists "staff read sservices"  on student_services;
drop policy if exists "staff write sservices" on student_services;
create policy "staff read sservices"  on student_services for select using (auth.role() = 'authenticated');
create policy "staff write sservices" on student_services for all    using (auth.role() = 'authenticated');

-- ─── payments: hizmete bağla (kısmi ödeme ledger'ı) ──────────────────────────
alter table payments add column if not exists service_id uuid references student_services(id) on delete cascade;
create index if not exists idx_payments_service on payments(service_id);
create index if not exists idx_student_services_student on student_services(student_id);

-- ─── seed: varsayılan hizmet kataloğu (yalnız boşsa) ─────────────────────────
insert into service_catalog (kind, name, price_eur, unit, sort)
select v.kind, v.name, v.price_eur, v.unit, v.sort
from (values
  ('package', '10 Ders Paketi',      700, 'paket', 1),
  ('lesson',  'Tek Ders (saatlik)',   80, 'saat',  2),
  ('rental',  'Ekipman Kiralama',     80, 'gün',   3),
  ('rental',  'Depolama',              5, 'gün',   4),
  ('camp',    'Konaklama - Çadır',    15, 'gece',  5),
  ('camp',    'Konaklama - Karavan',  25, 'gece',  6)
) as v(kind, name, price_eur, unit, sort)
where not exists (select 1 from service_catalog);
