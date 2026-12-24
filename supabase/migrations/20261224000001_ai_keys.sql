-- Chave da OpenAI de cada conta, fora de records para não entrar em mt-db nem no backup.
-- key vazia marca exclusão, para que outro aparelho não reenvie a chave apagada.
create table public.ai_keys (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  key text not null,
  updated_at bigint not null,
  synced_at timestamptz not null default now()
);

-- Mesma regra de records: a alteração mais antiga nunca substitui a mais nova.
create trigger ai_keys_keep_newest before insert or update on public.ai_keys
  for each row execute function public.records_keep_newest();

alter table public.ai_keys enable row level security;
revoke all on public.ai_keys from anon, authenticated;
grant select, insert, update on public.ai_keys to authenticated;

create policy "ler a propria" on public.ai_keys for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "criar a propria" on public.ai_keys for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "alterar a propria" on public.ai_keys for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
