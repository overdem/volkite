-- Volkite · Blog — admin taslak + medya → AI çok dilli içerik + Instagram önerisi

create table if not exists blog_posts (
  id           uuid primary key default gen_random_uuid(),
  slug         text unique,
  status       text default 'draft' check (status in ('draft','published')),
  cover_key    text,
  draft_notes  text,                              -- adminin ham notları (AI girdisi)
  title        jsonb default '{}'::jsonb,         -- {tr,en,bg,ro}
  excerpt      jsonb default '{}'::jsonb,         -- {tr,en,bg,ro}
  blocks       jsonb default '[]'::jsonb,         -- [{type,text{4}} | {type:'img',index,caption{4}}]
  media        jsonb default '[]'::jsonb,         -- [{key,type}]
  instagram    jsonb default '{}'::jsonb,         -- {caption{tr,en},hashtags[],mentions[]}
  author       uuid references profiles(id),
  created_at   timestamptz default now(),
  published_at timestamptz
);
create index if not exists idx_blog_status on blog_posts(status, published_at desc);

alter table blog_posts enable row level security;

-- Public yalnızca yayınlanmışları okur
drop policy if exists "blog public read" on blog_posts;
create policy "blog public read" on blog_posts for select using (status = 'published');

-- Personel (authenticated) tam yetki (taslaklar dahil)
drop policy if exists "blog staff all" on blog_posts;
create policy "blog staff all" on blog_posts for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
