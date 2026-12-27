-- Создаёт таблицы вопросов и прогресса, включает RLS и наполняет каталог.
-- Выполняется автоматически при первом старте Postgres.

-- Схема auth и функция auth.uid(), которые используют RLS-политики.
-- GoTrue дополнит схему своими таблицами (auth.users) при старте.
create schema if not exists auth;

create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(
    coalesce(
      current_setting('request.jwt.claims', true)::json ->> 'sub',
      (current_setting('request.jwt.claim.sub', true))
    ), ''
  )::uuid
$$;

create or replace function auth.role() returns text
language sql stable as $$
  select coalesce(
    current_setting('request.jwt.claims', true)::json ->> 'role',
    current_setting('request.jwt.claim.role', true)
  )
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant all on schema auth to supabase_auth_admin;
alter schema auth owner to supabase_auth_admin;

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  track text not null default 'js',
  topic text not null,
  level text not null default 'junior',
  question_ru text not null,
  question_en text not null,
  answer_ru text not null,
  answer_en text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  question_id uuid not null references public.questions(id) on delete cascade,
  done boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (user_id, question_id)
);

alter table public.questions enable row level security;
alter table public.progress enable row level security;

drop policy if exists "questions read for authed" on public.questions;
create policy "questions read for authed" on public.questions
  for select to authenticated using (true);

drop policy if exists "progress select own" on public.progress;
create policy "progress select own" on public.progress
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "progress insert own" on public.progress;
create policy "progress insert own" on public.progress
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "progress update own" on public.progress;
create policy "progress update own" on public.progress
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "progress delete own" on public.progress;
create policy "progress delete own" on public.progress
  for delete to authenticated using (auth.uid() = user_id);

-- Наполнение каталога вопросами выполняется в 02-questions.sql,
-- чтобы схема и данные оставались разделены.
