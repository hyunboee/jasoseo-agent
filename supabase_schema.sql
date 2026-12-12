-- jasoseo-agent Supabase 스키마 (프로젝트 jasoseo-agent 에 이미 적용됨).
-- 새 프로젝트에 다시 만들 때만 SQL Editor 에서 실행하세요.
-- 아래 '<허용할-이메일>' 을 실제 사용자 이메일로 바꾸세요 (이메일 인증을 마친 이 계정만 데이터에 접근).

create table public.jobs (
  id                   text primary key default gen_random_uuid()::text,
  company              text not null default '',
  role                 text not null default '',
  deadline             text not null default '',
  status               text not null default '작성전',
  url                  text not null default '',
  jd_raw               text not null default '',
  jd_highlighted_html  text,
  jd_image_data        text,
  specialized_prompt   text not null default '',
  research             jsonb not null default '{}'::jsonb,
  fit_score            int,
  normalized_url       text,
  dedup_key            text,
  jd_hash              text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index jobs_created_at_idx on public.jobs (created_at);
create index jobs_normalized_url_idx on public.jobs (normalized_url);

create table public.essays (
  id               text primary key default gen_random_uuid()::text,
  job_id           text not null references public.jobs(id) on delete cascade,
  title            text not null default '',
  question         text not null default '',
  char_limit       int  not null default 700,
  matched_exp      text not null default '',
  draft            text not null default '',
  versions         jsonb not null default '[]'::jsonb,
  last_evaluation  jsonb,
  chat_history     jsonb not null default '[]'::jsonb,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index essays_job_id_idx on public.essays (job_id);

create table public.seen_urls (
  id              bigint generated always as identity primary key,
  normalized_url  text not null,
  dedup_key       text not null,
  jd_hash         text not null,
  created_at      timestamptz not null default now()
);
create index seen_urls_url_idx on public.seen_urls (normalized_url);
create index seen_urls_dedup_idx on public.seen_urls (dedup_key);
create index seen_urls_hash_idx on public.seen_urls (jd_hash);

create table public.profile (
  id             text primary key,
  global_prompt  text not null default '',
  gemini_model   text,
  jd_view_mode   text,
  pane_widths    jsonb,
  updated_at     timestamptz not null default now()
);

create table public.experiences (
  id          text primary key,
  title       text not null default '',
  s           text not null default '',
  a           text not null default '',
  r           text not null default '',
  updated_at  timestamptz not null default now()
);

create table public.crawl_sources (
  id          text primary key,
  site        text not null,
  label       text not null default '',
  url         text not null unique,
  pages       int  not null default 1 check (pages between 1 and 3),
  enabled     boolean not null default true,
  created_at  timestamptz not null default now(),
  last_run    timestamptz,
  last_found  int
);

-- ===== 접근 제한 (RLS) =====
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = (select auth.uid())
      and lower(u.email) = lower('<허용할-이메일>')
      and u.email_confirmed_at is not null
  );
$$;
revoke all on function private.is_owner() from public, anon;
grant execute on function private.is_owner() to authenticated;

create or replace function public.am_i_owner()
returns boolean language sql stable security invoker set search_path = '' as $$ select private.is_owner(); $$;
revoke all on function public.am_i_owner() from public, anon;
grant execute on function public.am_i_owner() to authenticated;

alter table public.jobs          enable row level security;
alter table public.essays        enable row level security;
alter table public.seen_urls     enable row level security;
alter table public.profile       enable row level security;
alter table public.experiences   enable row level security;
alter table public.crawl_sources enable row level security;

create policy "owner only" on public.jobs          for all to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "owner only" on public.essays        for all to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "owner only" on public.seen_urls     for all to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "owner only" on public.profile       for all to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "owner only" on public.experiences   for all to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "owner only" on public.crawl_sources for all to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
-- 서버(GitHub Actions / agent.py)는 service_role 키를 쓰므로 RLS 를 우회합니다.


-- 수집 기록 (history 탭)
create table if not exists public.crawl_history (
  id bigint generated always as identity primary key,
  trigger text, status text, started_at timestamptz, finished_at timestamptz,
  discovered int default 0, already_loaded int default 0, new_found int default 0,
  saved int default 0, skipped int default 0, errors int default 0,
  sites jsonb, stopped_reason text, message text, created_at timestamptz default now()
);
alter table public.crawl_history enable row level security;
create policy "owner only" on public.crawl_history for all to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));

alter table public.crawl_history add column if not exists error_items jsonb;


-- 지식그래프 동기화 (PC ↔ 휴대폰): 추출 결과(cache)·대화(chat)·노드 위치(pos)
create table if not exists public.kg_store (
  id         text primary key,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.kg_store enable row level security;
create policy "owner only" on public.kg_store for all to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
