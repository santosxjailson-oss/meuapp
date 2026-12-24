-- Espelho de mt-db: um registro por caminho (plan/1, sessions/2026-12-23-3, diet/plan...).
-- data nulo marca exclusão, para que outro aparelho não reenvie o registro apagado.
create table public.records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  path text not null,
  data jsonb,
  updated_at bigint not null,
  synced_at timestamptz not null default now(),
  primary key (user_id, path)
);
create index records_synced on public.records (user_id, synced_at);

-- A alteração mais antiga nunca substitui a mais nova.
create function public.records_keep_newest() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.synced_at := now();
  return new;
end
$$;
create trigger records_keep_newest before insert or update on public.records
  for each row execute function public.records_keep_newest();

alter table public.records enable row level security;
revoke all on public.records from anon, authenticated;
grant select, insert, update on public.records to authenticated;

create policy "ler os proprios" on public.records for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "criar os proprios" on public.records for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "alterar os proprios" on public.records for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
