-- Adds 'alumni' and 'lecturer' package types (1 guest each).
-- Additive: only widens the package_type checks and the issue RPC mapping.
begin;

do $$
declare r record;
begin
  for r in
    select c.conrelid::regclass as tbl, c.conname
    from pg_constraint c
    where c.contype='c'
      and c.conrelid in ('public.shs_gala_orders'::regclass,'public.shs_gala_individual_passes'::regclass)
      and pg_get_constraintdef(c.oid) ilike '%package_type%'
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
  end loop;
end $$;

alter table public.shs_gala_orders
  add constraint shs_gala_orders_package_type_check
  check (package_type in ('single','couple','group_3','group_5','alumni','lecturer'));
alter table public.shs_gala_individual_passes
  add constraint shs_gala_individual_passes_package_type_check
  check (package_type in ('single','couple','group_3','group_5','alumni','lecturer'));

-- Same function as 20261123_partial_payment_upgrade.sql, with the two new types in the CASE.
create or replace function public.issue_shs_gala_purchase_with_balance(
  p_event_id uuid, p_package_type text, p_guest_count smallint, p_amount_due numeric,
  p_phone text, p_attendees jsonb, p_payments jsonb
) returns setof public.shs_gala_individual_passes
language plpgsql security invoker set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_expected_count integer;
  v_received numeric(10,2);
  v_order_id uuid;
  v_item jsonb;
  v_pass public.shs_gala_individual_passes;
  v_status text;
begin
  if v_user_id is null then raise exception 'Sign in is required to issue passes.'; end if;
  if coalesce(public.current_shs_gala_role(),'') not in ('admin','pass-desk') then raise exception 'Only admins and pass desk staff can issue passes.'; end if;
  v_expected_count := case p_package_type when 'single' then 1 when 'couple' then 2 when 'group_3' then 3 when 'group_5' then 5 when 'alumni' then 1 when 'lecturer' then 1 else null end;
  if v_expected_count is null or p_guest_count <> v_expected_count then raise exception 'The package and guest count do not match.'; end if;
  if coalesce(jsonb_typeof(p_attendees),'') <> 'array' or coalesce(jsonb_array_length(p_attendees),0) <> v_expected_count then raise exception 'Enter each guest before issuing passes.'; end if;
  if coalesce(jsonb_typeof(p_payments),'') <> 'array' then raise exception 'Payment transactions must be provided as a list.'; end if;
  if p_amount_due is distinct from (case p_package_type when 'single' then 900 when 'couple' then 1700 when 'group_3' then 2400 when 'group_5' then 3900 when 'alumni' then 1000 when 'lecturer' then 1500 end) then raise exception 'The package total must match the agreed price for this package.'; end if;
  if p_amount_due is null or p_amount_due <= 0 or coalesce(trim(p_phone),'') = '' then raise exception 'A valid package total and contact phone are required.'; end if;
  if exists (select 1 from jsonb_array_elements(p_attendees) as guest(item) where char_length(trim(coalesce(item->>'fullName',''))) < 2 or coalesce(item->>'department','') not in ('Medical Laboratory Sciences','Nursing','Clinical Medicine','Public Health','Community Health')) then raise exception 'Each pass needs a guest name and valid department.'; end if;
  if exists (select 1 from jsonb_array_elements(p_payments) as payment(item) where char_length(trim(coalesce(item->>'mpesaCode',''))) < 6 or coalesce((item->>'amount')::numeric,0) <= 0) then raise exception 'Each transaction needs a valid code and positive amount.'; end if;
  if (select count(distinct upper(trim(item->>'mpesaCode'))) from jsonb_array_elements(p_payments) as payment(item)) <> jsonb_array_length(p_payments) then raise exception 'M-Pesa transaction codes must be unique.'; end if;
  if exists (select 1 from jsonb_array_elements(p_payments) as payment(item) join public.shs_gala_tickets t on upper(trim(t.mpesa_code)) = upper(trim(item->>'mpesaCode'))) then raise exception 'An M-Pesa transaction code has already been used.'; end if;
  if exists (select 1 from jsonb_array_elements(p_payments) as payment(item) join public.shs_gala_payments t on upper(trim(t.mpesa_code)) = upper(trim(item->>'mpesaCode'))) then raise exception 'An M-Pesa transaction code has already been used.'; end if;
  select coalesce(sum((item->>'amount')::numeric),0) into v_received from jsonb_array_elements(p_payments) as payment(item);
  if v_received > p_amount_due then raise exception 'Recorded payments cannot exceed the package total.'; end if;
  v_status := case when v_received >= p_amount_due then 'paid' else 'pending' end;
  insert into public.shs_gala_orders(event_id,package_type,guest_count,amount_due,payment_status,created_by)
    values(p_event_id,p_package_type,p_guest_count,p_amount_due,v_status,v_user_id) returning id into v_order_id;
  for v_item in select item from jsonb_array_elements(p_payments) as payment(item) loop
    insert into public.shs_gala_payments(order_id,mpesa_code,amount,recorded_by)
      values(v_order_id,upper(trim(v_item->>'mpesaCode')),(v_item->>'amount')::numeric,v_user_id);
  end loop;
  for v_item in select item from jsonb_array_elements(p_attendees) as guest(item) loop
    insert into public.shs_gala_individual_passes(order_id,event_id,full_name,phone,department,package_type,guest_count,payment_status,status,issued_by)
      values(v_order_id,p_event_id,trim(v_item->>'fullName'),trim(p_phone),v_item->>'department',p_package_type,1,v_status,'Not checked in',v_user_id)
      returning * into v_pass;
    return next v_pass;
  end loop;
end;
$$;
revoke all on function public.issue_shs_gala_purchase_with_balance(uuid,text,smallint,numeric,text,jsonb,jsonb) from public, anon;
grant execute on function public.issue_shs_gala_purchase_with_balance(uuid,text,smallint,numeric,text,jsonb,jsonb) to authenticated;

commit;
