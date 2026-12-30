-- ============================================================
-- NEXT SWING · 내 일정 — 회원이 직접 적는 라운딩 · 스크린 같은 날
--
-- 회원 앱에 「나의 코스」를 열 때 한 번만 돌린다. 다시 돌려도 된다.
-- 회원은 자기 일정을 넣고 지운다. 확인 표시와 한마디는 프로만 적는다.
-- ============================================================
create table if not exists public.golf_days (
  id         uuid primary key default gen_random_uuid(),
  owner      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day        date not null,
  kind       text not null check (char_length(kind) between 1 and 12),
  memo       text check (char_length(memo) <= 40),
  created_at timestamptz not null default now(),
  seen_at    timestamptz,
  reply      text check (char_length(reply) <= 120),
  replied_at timestamptz
);
create index if not exists golf_days_owner on public.golf_days (owner, day);

alter table public.golf_days enable row level security;

drop policy if exists gd_sel on public.golf_days;
create policy gd_sel on public.golf_days for select
  using (owner = auth.uid() or public.is_pro());
drop policy if exists gd_ins on public.golf_days;
create policy gd_ins on public.golf_days for insert
  with check (owner = auth.uid() and seen_at is null and reply is null and replied_at is null);
drop policy if exists gd_upd on public.golf_days;
create policy gd_upd on public.golf_days for update
  using (public.is_pro()) with check (public.is_pro());
drop policy if exists gd_del on public.golf_days;
create policy gd_del on public.golf_days for delete using (owner = auth.uid());

-- 2026-10-30 부터 Supabase 는 새 표에 권한을 저절로 주지 않는다. 이 줄이 없으면 앱이 표를 못 읽는다.
-- (누가 어느 줄을 보고 고치는지는 위의 접근 규칙이 정한다)
grant select, insert, update, delete on public.golf_days to authenticated;
