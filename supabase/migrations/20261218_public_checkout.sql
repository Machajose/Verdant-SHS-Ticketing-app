-- Public STK-push checkout (api/pay/*). Run once in the Supabase SQL editor.

-- 1. Columns the checkout stores on each order
alter table public.shs_gala_orders
  add column if not exists external_reference text unique,
  add column if not exists phone text,
  add column if not exists buyer_name text,
  add column if not exists attendees jsonb;

-- 2. Orders, payments and passes created by the server have no logged-in admin
alter table public.shs_gala_orders alter column created_by drop not null;
alter table public.shs_gala_payments alter column recorded_by drop not null;
alter table public.shs_gala_individual_passes alter column issued_by drop not null;

-- 3. Let the server key (service_role) use the tables. anon stays blocked.
grant select, insert, update on public.shs_gala_orders to service_role;
grant select, insert on public.shs_gala_payments to service_role;
grant select, insert on public.shs_gala_individual_passes to service_role;
grant usage, select on sequence public.shs_gala_ticket_number_seq to service_role;
