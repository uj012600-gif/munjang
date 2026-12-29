-- Supabase SQL Editor에서 전체 실행하세요.
create table if not exists public.works (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  description text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default '새로운 화',
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.works enable row level security;
alter table public.chapters enable row level security;
create policy "Users manage own works" on public.works
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own chapters" on public.chapters
  for all to authenticated using (auth.uid() = user_id) with check (
    auth.uid() = user_id and exists (
      select 1 from public.works where works.id = chapters.work_id and works.user_id = auth.uid()
    )
  );
create index if not exists chapters_work_id_idx on public.chapters(work_id);
