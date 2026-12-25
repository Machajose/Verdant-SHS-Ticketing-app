-- Buyer email for automatic ticket emails.
alter table public.shs_gala_orders add column if not exists email text;
