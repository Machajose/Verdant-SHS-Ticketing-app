-- Lets the server check that the person sending reminders is an organizer.
grant select on public.shs_gala_organizers to service_role;
grant select on public.shs_gala_orders to service_role;
grant select on public.shs_gala_payments to service_role;
