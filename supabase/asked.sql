-- ============================================================
-- NEXT SWING · 질문한 시각 — 한 번만 돌린다. 다시 돌려도 된다.
--
-- 프로가 먼저 한마디 남긴 스윙에도 회원이 질문할 수 있으려면, 그 말이 질문보다
-- 먼저였는지 나중이었는지 알아야 한다. 시각은 회원 폰이 아니라 서버가 적는다.
-- 이 칸이 없어도 앱은 돈다 (그때는 프로가 아직 답하지 않은 스윙에만 질문할 수 있다).
-- ============================================================
alter table public.swings add column if not exists asked_at timestamptz;

create or replace function public.stamp_asked() returns trigger
language plpgsql set search_path = public as $$
begin
  if not new.want_comment then
    new.asked_at := null;
  elsif tg_op = 'INSERT' then
    new.asked_at := now();
  elsif not old.want_comment then
    new.asked_at := now();
  else
    new.asked_at := old.asked_at;
  end if;
  return new;
end $$;

-- 전에 한 질문은 올린 때를 질문한 때로 본다 (시각을 적는 장치를 걸기 전에 채운다)
drop trigger if exists stamp_asked on public.swings;
update public.swings set asked_at = created_at where want_comment and asked_at is null;
create trigger stamp_asked before insert or update on public.swings
  for each row execute function public.stamp_asked();

notify pgrst, 'reload schema';
