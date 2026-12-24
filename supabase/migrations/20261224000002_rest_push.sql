-- Aviso do fim do descanso: uma linha por aparelho inscrito em Web Push.
create table public.rest_push (
  -- só serviços de push conhecidos: a função faz POST neste endereço
  endpoint text primary key check (endpoint ~ '^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  end_at timestamptz
);
create index rest_push_due on public.rest_push (end_at) where end_at is not null;

alter table public.rest_push enable row level security;
revoke all on public.rest_push from anon, authenticated;
grant select, insert, update, delete on public.rest_push to authenticated, service_role;
create policy "os proprios aparelhos" on public.rest_push for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- O horário sai do relógio do servidor. p_seconds: >0 agenda, 0 cancela, nulo apaga.
create function public.rest_schedule(p_endpoint text, p_seconds int) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if p_seconds is null then
    delete from public.rest_push where endpoint = p_endpoint;
  else
    insert into public.rest_push (endpoint, end_at)
    values (p_endpoint, case when p_seconds > 0 then now() + make_interval(secs => least(p_seconds, 3600)) end)
    on conflict (endpoint) do update set end_at = excluded.end_at;
  end if;
end
$$;
revoke execute on function public.rest_schedule(text, int) from public, anon;
grant execute on function public.rest_schedule(text, int) to authenticated;

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- A cada 5 s, chama a função só se houver descanso vencendo.
select cron.schedule('rest-push', '5 seconds', $$
  select net.http_post(
    url := 'https://ijzwkkxluoiemoklmyup.supabase.co/functions/v1/rest-push',
    body := '{}'::jsonb,
    timeout_milliseconds := 15000
  )
  where exists (select 1 from public.rest_push where end_at <= now() + interval '6 seconds')
$$);
select cron.schedule('rest-push-limpeza', '0 3 * * *', $$
  delete from cron.job_run_details where end_time < now() - interval '1 day'
$$);
