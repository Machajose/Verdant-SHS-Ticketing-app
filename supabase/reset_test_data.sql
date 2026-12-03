-- FRESH START: deletes ALL tickets, orders, payments and passes (the mock/test data).
-- Keeps: shs_gala_organizers (your admin roles), auth users, tables, functions, policies.
-- Run in Supabase SQL Editor. This cannot be undone.
-- Optional safety copy first (uncomment):
--   create table if not exists public.shs_gala_reset_backup_orders   as select * from public.shs_gala_orders;
--   create table if not exists public.shs_gala_reset_backup_payments as select * from public.shs_gala_payments;
--   create table if not exists public.shs_gala_reset_backup_passes   as select * from public.shs_gala_individual_passes;
--   create table if not exists public.shs_gala_reset_backup_tickets  as select * from public.shs_gala_tickets;
begin;
delete from public.shs_gala_payments;
delete from public.shs_gala_individual_passes;
delete from public.shs_gala_orders;
delete from public.shs_gala_tickets;
alter sequence public.shs_gala_ticket_number_seq restart with 1;
commit;

-- Check: all four should be 0, organizers should still list your team.
select (select count(*) from public.shs_gala_orders) orders,
       (select count(*) from public.shs_gala_payments) payments,
       (select count(*) from public.shs_gala_individual_passes) passes,
       (select count(*) from public.shs_gala_tickets) legacy_tickets,
       (select count(*) from public.shs_gala_organizers) organizers_kept;
