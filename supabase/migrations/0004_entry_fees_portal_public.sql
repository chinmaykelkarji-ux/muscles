-- Muscles, Stages 3 to 6: entry by QR, fees and renewals, dashboard,
-- member portal, public gym page.
-- Run once in Supabase > SQL Editor, after 0003_paused_days.sql.

begin;

-- ================================================================ entry

alter table public.entries
  add column card_shared boolean not null default false,
  add check (length(override_reason) <= 200);

-- Marks entry for a scanned QR code. All the door rules live here,
-- so they cannot be skipped from a phone.
create function public.mark_entry(p_token uuid, p_device text, p_reason text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  g uuid := private.my_gym_id();
  m public.members;
  reason text := nullif(btrim(p_reason), '');
  blocked text;
  last_here timestamptz;
  shared boolean;
  answer jsonb;
begin
  if g is null then
    raise exception 'no gym for this login' using errcode = '42501';
  end if;
  if coalesce(length(p_device), 0) not between 1 and 100 then
    raise exception 'device missing' using errcode = '22023';
  end if;

  -- "for update" makes two phones scanning at the same moment take turns
  select * into m from public.members where qr_token = p_token and gym_id = g for update;
  if not found then
    return jsonb_build_object('result', 'unknown');
  end if;
  answer := jsonb_build_object('name', m.full_name, 'photo_path', m.photo_path,
    'plan_end', m.plan_end, 'due', m.due_amount);

  -- the same phone scanning the same card again does not make a second entry
  select max(entered_at) into last_here from public.entries
  where member_id = m.id and device_id = p_device
    and entered_at > now() - interval '10 minutes';
  if last_here is not null then
    return answer || jsonb_build_object('result', 'already', 'at', last_here);
  end if;

  blocked := case when m.paused then 'paused'
                  when m.plan_end < private.today() then 'expired' end;
  if blocked is not null and reason is null then
    return answer || jsonb_build_object('result', blocked);
  end if;

  shared := exists (
    select 1 from public.entries
    where member_id = m.id and device_id is distinct from p_device
      and entered_at > now() - interval '10 minutes');

  insert into public.entries (gym_id, member_id, device_id, marked_by, override_reason, card_shared)
  values (g, m.id, p_device, auth.uid(), case when blocked is not null then reason end, shared);
  return answer || jsonb_build_object('result', 'ok', 'shared', shared);
end $$;

create view public.entry_list with (security_invoker = true) as
select e.id, e.member_id, e.entered_at, e.override_reason, e.card_shared, m.full_name
from public.entries e join public.members m on m.id = e.member_id;

-- ================================================================ fees

-- Unpaid money from earlier plans. It moves here when a plan is renewed.
drop view public.member_list;
alter table public.members add column carried_due integer not null default 0 check (carried_due >= 0);
alter table public.members drop constraint members_check1;
alter table public.members drop column due_amount;
alter table public.members
  add column due_amount integer not null generated always as (fee_amount + carried_due - amount_paid) stored,
  add constraint members_paid_within_total check (amount_paid between 0 and fee_amount + carried_due);

create view public.member_list with (security_invoker = true) as
select
  id, full_name, phone, photo_path, plan, plan_end, due_amount,
  case
    when paused then 'paused'
    when plan_end < private.today() then 'expired'
    else 'active'
  end as status,
  full_name || ' ' || phone as search_text
from public.members;

create function public.take_payment(
  p_member uuid, p_amount integer, p_method public.payment_method, p_paid_on date
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  m public.members;
  receipt integer;
begin
  select * into m from public.members
  where id = p_member and gym_id = private.my_gym_id() for update;
  if not found then
    raise exception 'no such member' using errcode = '42501';
  end if;
  if p_paid_on > private.today() then
    raise exception 'date in future' using errcode = '22023';
  end if;
  -- paying more than the dues is refused by the check on members
  insert into public.payments (gym_id, member_id, cycle_no, amount, paid_on, method)
  values (m.gym_id, m.id, m.cycle_no, p_amount, p_paid_on, p_method)
  returning receipt_no into receipt;
  return receipt;
end $$;

-- p_cycle is the plan period the person was looking at. If it has moved on
-- (a double tap, or someone else renewed first), nothing happens.
create function public.renew_member(
  p_member uuid, p_cycle integer, p_plan public.plan_type, p_start date, p_end date,
  p_fee integer, p_paid integer, p_method public.payment_method
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  m public.members;
begin
  select * into m from public.members
  where id = p_member and gym_id = private.my_gym_id() for update;
  if not found then
    raise exception 'no such member' using errcode = '42501';
  end if;
  if m.cycle_no <> p_cycle then
    raise exception 'already renewed' using errcode = 'P0001';
  end if;
  if m.paused then
    raise exception 'member is paused' using errcode = '22023';
  end if;

  update public.members set
    cycle_no = m.cycle_no + 1, carried_due = m.due_amount,
    plan = p_plan, plan_start = p_start, plan_end = p_end, fee_amount = p_fee
  where id = m.id;

  if p_paid <> 0 then
    insert into public.payments (gym_id, member_id, cycle_no, amount, paid_on, method)
    values (m.gym_id, m.id, m.cycle_no + 1, p_paid, private.today(), p_method);
  end if;
end $$;

-- Collected today, this week (from Monday), this month. Only for the owner.
create function public.fee_totals() returns table (today bigint, week bigint, month bigint)
language sql stable security invoker set search_path = '' as $$
  select
    coalesce(sum(amount) filter (where paid_on = private.today()), 0),
    coalesce(sum(amount) filter (where paid_on >= date_trunc('week', private.today()::timestamp)::date), 0),
    coalesce(sum(amount) filter (where paid_on >= date_trunc('month', private.today()::timestamp)::date), 0)
  from public.payments
  where (select private.am_owner())
    and paid_on >= private.today() - 31
$$;

create function public.dashboard() returns table (
  entries_today bigint, active_members bigint, dues_total bigint, dues_members bigint, expiring bigint
)
language sql stable security invoker set search_path = '' as $$
  select
    (select count(*) from public.entries
     where entered_at >= private.today()::timestamp at time zone 'Asia/Kolkata'),
    count(*) filter (where not paused and plan_end >= private.today()),
    coalesce(sum(due_amount), 0),
    count(*) filter (where due_amount > 0),
    count(*) filter (where not paused and plan_end between private.today() and private.today() + 7)
  from public.members
$$;

-- Totals, plan periods and QR codes can no longer be changed directly.
revoke insert, update on public.members from authenticated;
grant insert (gym_id, full_name, phone, photo_path, join_date, plan, plan_start, plan_end, fee_amount, notes)
  on public.members to authenticated;
grant update (full_name, phone, photo_path, join_date, plan, plan_start, plan_end, fee_amount, notes, paused)
  on public.members to authenticated;

-- ================================================================ member portal

-- What a member may see: only rows with their own OTP-verified phone number.
create function public.my_memberships() returns table (
  member_id uuid, gym_name text, full_name text, plan public.plan_type,
  plan_start date, plan_end date, total_fee integer, amount_paid integer, due_amount integer,
  status text, entries timestamptz[]
)
language sql stable security definer set search_path = '' as $$
  select m.id, g.name, m.full_name, m.plan, m.plan_start, m.plan_end,
    m.fee_amount + m.carried_due, m.amount_paid, m.due_amount,
    case when m.paused then 'paused'
         when m.plan_end < private.today() then 'expired' else 'active' end,
    array(select e.entered_at from public.entries e
          where e.member_id = m.id order by e.entered_at desc limit 50)
  from public.members m join public.gyms g on g.id = m.gym_id
  where m.phone = private.my_phone()
  order by m.created_at desc
$$;
create index members_phone on public.members (phone);

-- ================================================================ public gym page

alter table public.gyms
  add column photo_paths text[] not null default '{}' check (cardinality(photo_paths) <= 6),
  add column price_monthly integer check (price_monthly between 1 and 1000000),
  add column price_quarterly integer check (price_quarterly between 1 and 1000000),
  add column price_half_yearly integer check (price_half_yearly between 1 and 1000000),
  add column price_yearly integer check (price_yearly between 1 and 1000000);
grant update (photo_paths, price_monthly, price_quarterly, price_half_yearly, price_yearly)
  on public.gyms to authenticated;

create or replace view public.my_gym with (security_invoker = true) as
select g.id, g.name, g.slug, g.address, g.phone, g.logo_path, g.opening_hours, s.role,
  g.photo_paths, g.price_monthly, g.price_quarterly, g.price_half_yearly, g.price_yearly
from public.gym_staff s
join public.gyms g on g.id = s.gym_id
where s.user_id = (select auth.uid());

create function public.public_gym(p_slug text) returns table (
  name text, address text, phone text, logo_path text, opening_hours text, photo_paths text[],
  price_monthly integer, price_quarterly integer, price_half_yearly integer, price_yearly integer
)
language sql stable security definer set search_path = '' as $$
  select name, address, phone, logo_path, opening_hours, photo_paths,
    price_monthly, price_quarterly, price_half_yearly, price_yearly
  from public.gyms where slug = p_slug
$$;

-- People who pressed "Join now" and wait for the owner.
create table public.join_requests (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms (id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) between 1 and 100),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  plan public.plan_type not null,
  created_at timestamptz not null default now(),
  unique (gym_id, phone)
);

create function public.request_join(
  p_slug text, p_full_name text, p_phone text, p_plan public.plan_type
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  g uuid;
begin
  select id into g from public.gyms where slug = p_slug;
  -- The visitor always gets the same answer, so this form
  -- cannot be used to find out who is a member.
  if g is null
    or exists (select 1 from public.members where gym_id = g and phone = p_phone)
    or (select count(*) from public.join_requests where gym_id = g) >= 200
  then return; end if;
  insert into public.join_requests (gym_id, full_name, phone, plan)
  values (g, btrim(p_full_name), p_phone, p_plan)
  on conflict (gym_id, phone) do nothing;
end $$;

-- Adding the member finishes their request.
create function private.finish_join_request() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.join_requests where gym_id = new.gym_id and phone = new.phone;
  return null;
end $$;
create trigger members_finish_join_request after insert on public.members
for each row execute function private.finish_join_request();

alter table public.join_requests enable row level security;
create policy "owner sees own requests" on public.join_requests for select to authenticated
  using (gym_id = (select private.my_gym_id()) and (select private.am_owner()));
create policy "owner removes own requests" on public.join_requests for delete to authenticated
  using (gym_id = (select private.my_gym_id()) and (select private.am_owner()));

-- ================================================================ who may touch what

revoke all on public.join_requests, public.member_list, public.entry_list from public, anon, authenticated;
grant select, delete on public.join_requests to authenticated;
grant select on public.member_list, public.entry_list to authenticated;

revoke all on function private.finish_join_request() from public, anon, authenticated;
revoke all on function
  public.mark_entry(uuid, text, text),
  public.take_payment(uuid, integer, public.payment_method, date),
  public.renew_member(uuid, integer, public.plan_type, date, date, integer, integer, public.payment_method),
  public.fee_totals(), public.dashboard(), public.my_memberships(),
  public.public_gym(text), public.request_join(text, text, text, public.plan_type)
from public, anon, authenticated;
grant execute on function
  public.mark_entry(uuid, text, text),
  public.take_payment(uuid, integer, public.payment_method, date),
  public.renew_member(uuid, integer, public.plan_type, date, date, integer, integer, public.payment_method),
  public.fee_totals(), public.dashboard(), public.my_memberships()
to authenticated;
-- the only two things a visitor without a login can do
grant execute on function
  public.public_gym(text), public.request_join(text, text, text, public.plan_type)
to anon, authenticated;

commit;
