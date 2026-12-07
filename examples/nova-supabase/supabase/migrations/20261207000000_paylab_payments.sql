-- Wallet top-ups paid through PayLab. One row per payment attempt.
create table if not exists public.paylab_payments (
  reference   text primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  amount      bigint not null check (amount > 0),        -- kobo
  status      text not null default 'pending',          -- mirrors PayLab's payment status
  credited_at timestamptz,                              -- set once, when the wallet is credited
  created_at  timestamptz not null default now()
);
alter table public.paylab_payments enable row level security;
create policy "users read their own payments" on public.paylab_payments for select using (auth.uid() = user_id);
-- No insert/update policies: only the Edge Functions (service role) write here.

-- Credit exactly once, however many times the webhook or the app asks.
create or replace function public.paylab_mark_paid(p_reference text, p_received bigint)
returns boolean language plpgsql security definer set search_path = public as $$
declare r public.paylab_payments;
begin
  update public.paylab_payments
     set status = 'succeeded', credited_at = now()
   where reference = p_reference and credited_at is null
   returning * into r;
  if not found then return false; end if;
  -- Replace with NOVA's own wallet credit, for example:
  -- perform public.credit_wallet(r.user_id, p_received, 'paylab:' || p_reference);
  return true;
end $$;
revoke all on function public.paylab_mark_paid(text, bigint) from public, anon, authenticated;
