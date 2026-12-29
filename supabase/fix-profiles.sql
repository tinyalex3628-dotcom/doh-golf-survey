-- ============================================================
-- 보안 — 회원이 스스로 「프로」가 되는 것을 막는다
--
-- profiles 는 본인이 자기 줄을 고칠 수 있다(닉네임 때문에). 그런데 어느 칸을
-- 고치는지는 안 가려서, 회원이 자기 is_pro 를 켜면 모두의 영상이 열렸다.
-- 프로만 고치는 세 칸(is_pro · plan · research)은 회원이 보내도 원래 값으로 둔다.
-- SQL Editor 에서 프로를 지정하는 것은 그대로 된다. 여러 번 돌려도 된다.
-- ============================================================
alter table public.profiles add column if not exists plan text not null default '베타';
alter table public.profiles add column if not exists research jsonb;

create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_pro() then return new; end if;
  if tg_op = 'INSERT' then
    new.is_pro := false; new.plan := '베타'; new.research := null;
  else
    new.is_pro := old.is_pro; new.plan := old.plan; new.research := old.research;
  end if;
  return new;
end $$;

drop trigger if exists guard_profile on public.profiles;
create trigger guard_profile before insert or update on public.profiles
  for each row execute function public.guard_profile();

-- 돌린 뒤 확인: 프로로 되어 있는 계정이 이도형 프로 것뿐인지 본다
select id, nickname, created_at from public.profiles where is_pro;
