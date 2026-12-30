-- ============================================================
-- NEXT SWING · 나의 코스 — 회원마다 한 줄
--
-- 「나의 코스」를 켜기 전에 한 번만 돌린다. 이미 만들어져 있어도 다시 돌려도 된다.
-- 다른 표는 건드리지 않는다.
-- ============================================================

-- data = 목표 일곱 칸 · 기간 · 지금 자리 · 필드 날짜 · 프로가 남긴 한 줄
-- (모양은 src/road.js 머리말에 있다)
create table if not exists public.roads (
  owner      uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.roads enable row level security;

-- 회원은 자기 것만 본다. 쓰는 것은 프로만 한다.
drop policy if exists rd_sel on public.roads;
create policy rd_sel on public.roads for select
  using (owner = auth.uid() or public.is_pro());
drop policy if exists rd_ins on public.roads;
create policy rd_ins on public.roads for insert with check (public.is_pro());
drop policy if exists rd_upd on public.roads;
create policy rd_upd on public.roads for update
  using (public.is_pro()) with check (public.is_pro());
drop policy if exists rd_del on public.roads;
create policy rd_del on public.roads for delete using (public.is_pro());

-- 2026-10-30 부터 Supabase 는 새 표에 권한을 저절로 주지 않는다. 이 줄이 없으면 앱이 표를 못 읽는다.
-- (누가 어느 줄을 보고 고치는지는 위의 접근 규칙이 정한다)
grant select, insert, update, delete on public.roads to authenticated;
