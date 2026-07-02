-- Volkite · Galeri (albümler + medya) — admin yönetimli, public görüntülenir

create table if not exists gallery_albums (
  id         uuid primary key default gen_random_uuid(),
  slug       text unique not null,
  title_tr   text not null,
  title_en   text,
  title_bg   text,
  title_ro   text,
  category   text,                     -- opsiyonel gruplama etiketi
  cover_key  text,                     -- R2 key (kapak); yoksa ilk item
  sort       int default 0,
  active     boolean default true,
  created_at timestamptz default now()
);

create table if not exists gallery_items (
  id         uuid primary key default gen_random_uuid(),
  album_id   uuid references gallery_albums(id) on delete cascade,
  type       text default 'photo' check (type in ('photo','video')),
  r2_key     text not null,
  caption    text,
  sort       int default 0,
  created_at timestamptz default now()
);
create index if not exists idx_gallery_items_album on gallery_items(album_id, sort);

alter table gallery_albums enable row level security;
alter table gallery_items  enable row level security;

-- Public okuma (herkes görebilir)
drop policy if exists "gallery_albums public read" on gallery_albums;
create policy "gallery_albums public read" on gallery_albums for select using (true);
drop policy if exists "gallery_items public read" on gallery_items;
create policy "gallery_items public read" on gallery_items for select using (true);

-- Personel (authenticated) tam yetki
drop policy if exists "gallery_albums staff write" on gallery_albums;
create policy "gallery_albums staff write" on gallery_albums for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
drop policy if exists "gallery_items staff write" on gallery_items;
create policy "gallery_items staff write" on gallery_items for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
