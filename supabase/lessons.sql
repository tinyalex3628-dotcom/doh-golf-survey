-- ============================================================
-- NEXT SWING · 레슨 요약 — 레슨 녹음을 정리한 글
--
-- 「레슨 요약」을 열 때 한 번만 돌린다. 다시 돌려도 된다.
-- 프로의 컴퓨터가 초안을 올리고, 프로가 콘솔에서 「보내기」를 눌러야 회원에게 보인다.
-- 녹음과 받아쓴 글은 여기 오지 않는다. 요약만 온다.
-- ============================================================
create table if not exists public.lessons (
  id         uuid primary key default gen_random_uuid(),          -- 녹음 내용으로 만든 번호. 같은 녹음은 한 장이다
  owner      uuid references auth.users(id) on delete cascade,    -- 보내기 전에는 비어 있을 수 있다 (누구인지 못 찾은 녹음)
  file       text not null check (char_length(file) <= 160),
  day        date not null,
  mins       int  not null default 0 check (mins between 0 and 1000),
  title      text not null default '' check (char_length(title) <= 120),
  body       jsonb not null default '{}' check (octet_length(body::text) <= 20000),
  created_at timestamptz not null default now(),
  sent_at    timestamptz,
  read_at    timestamptz,
  -- 받을 사람이 없거나 프로만 볼 「확인해 주세요」가 남아 있으면 보낼 수 없다
  constraint lessons_sent check (sent_at is null or (owner is not null and not (body ? 'unsure')))
);
create index if not exists lessons_owner on public.lessons (owner, day desc);

alter table public.lessons enable row level security;

-- 회원은 자기에게 온 것만 본다. 보내기 전 초안은 자기 것이어도 안 보인다
drop policy if exists ls_sel on public.lessons;
create policy ls_sel on public.lessons for select
  using (public.is_pro() or (owner = auth.uid() and sent_at is not null));
drop policy if exists ls_ins on public.lessons;
create policy ls_ins on public.lessons for insert with check (public.is_pro());
drop policy if exists ls_upd on public.lessons;
create policy ls_upd on public.lessons for update
  using (public.is_pro()) with check (public.is_pro());
drop policy if exists ls_del on public.lessons;
create policy ls_del on public.lessons for delete using (public.is_pro());

-- 회원이 남기는 것은 「읽었다」 하나뿐이다. 글은 못 고친다
create or replace function public.read_lesson(lid uuid) returns void
language sql security definer set search_path = '' as $$
  update public.lessons set read_at = coalesce(read_at, now())
   where id = lid and owner = (select auth.uid()) and sent_at is not null
$$;
revoke all on function public.read_lesson(uuid) from public, anon;
grant execute on function public.read_lesson(uuid) to authenticated;

-- 새 표에는 권한이 저절로 붙지 않는다. 이 줄이 없으면 앱이 표를 못 읽는다.
grant select, insert, update, delete on public.lessons to authenticated;
