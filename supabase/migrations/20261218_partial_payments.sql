-- Instalment payments for the public checkout. Run once in the Supabase SQL editor.
-- Each STK push is one "attempt"; an order can have several successful attempts.
create table if not exists public.shs_gala_payment_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.shs_gala_orders(id) on delete cascade,
  reference text not null unique,
  amount numeric(10,2) not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending','success','failed')),
  created_at timestamptz not null default now()
);
alter table public.shs_gala_payment_attempts enable row level security;
revoke all on public.shs_gala_payment_attempts from anon, authenticated;
grant select, insert, update on public.shs_gala_payment_attempts to service_role;
