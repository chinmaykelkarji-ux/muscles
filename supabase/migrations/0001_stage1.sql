-- Muscles, Stage 1: tables + the lock that keeps every gym's data separate.
-- Run once in Supabase > SQL Editor. It either finishes completely or changes nothing.

begin;

-- ---------------------------------------------------------------- tables

create type public.staff_role as enum ('owner', 'staff');
create type public.plan_type as enum ('monthly', 'quarterly', 'half_yearly', 'yearly');
create type public.payment_method as enum ('cash', 'upi');

create table public.gyms (
  id uuid primary key default gen_random_uuid(),
  -- one owner creates one gym
  owner_id uuid not null unique references auth.users (id) on delete restrict,
  name text not null check (length(btrim(name)) between 1 and 100),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  address text,
  phone text,
  logo_path text,
  opening_hours text,
  last_receipt_no integer not null default 0,
  created_at timestamptz not null default now()
);

-- Everyone who works at a gym, including the owner. One login = one gym.
create table public.gym_staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  gym_id uuid not null references public.gyms (id) on delete cascade,
  role public.staff_role not null,
  full_name text,
  created_at timestamptz not null default now()
);
create index gym_staff_gym on public.gym_staff (gym_id);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms (id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) between 1 and 100),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  photo_path text,
  join_date date not null,
  plan public.plan_type not null,
  plan_start date not null,
  plan_end date not null,
  -- goes up by 1 at each renewal; ties payments to the right plan period
  cycle_no integer not null default 1 check (cycle_no > 0),
  fee_amount integer not null check (fee_amount between 0 and 1000000),
  -- always worked out from the payments table, never typed in
  amount_paid integer not null default 0,
  due_amount integer not null generated always as (fee_amount - amount_paid) stored,
  paused boolean not null default false,
  notes text check (length(notes) <= 1000),
  -- the secret inside the member's QR code
  qr_token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  check (plan_end >= plan_start),
  check (amount_paid between 0 and fee_amount),
  unique (gym_id, phone),
  unique (id, gym_id)
);
create index members_gym_name on public.members (gym_id, full_name, id);
create index members_gym_end on public.members (gym_id, plan_end);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms (id) on delete cascade,
  member_id uuid,
  cycle_no integer not null,
  amount integer not null check (amount > 0),
  paid_on date not null,
  method public.payment_method not null,
  receipt_no integer not null,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (gym_id, receipt_no),
  -- A payment can only point to a member of the same gym.
  -- If the member is deleted, the money stays in the gym's totals.
  foreign key (member_id, gym_id) references public.members (id, gym_id)
    on delete set null (member_id)
);
create index payments_member on public.payments (member_id, cycle_no);
create index payments_gym_date on public.payments (gym_id, paid_on);

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms (id) on delete cascade,
  member_id uuid not null,
  entered_at timestamptz not null default now(),
  device_id text,
  marked_by uuid default auth.uid() references auth.users (id) on delete set null,
  override_reason text,
  foreign key (member_id, gym_id) references public.members (id, gym_id) on delete cascade
);
create index entries_member_time on public.entries (member_id, entered_at desc);
create index entries_gym_time on public.entries (gym_id, entered_at desc);

-- ---------------------------------------------------------------- helpers
-- Kept in a private schema so they cannot be called from the internet.

create schema private;

create function private.my_gym_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select gym_id from public.gym_staff where user_id = (select auth.uid())
$$;

create function private.am_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.gym_staff
    where user_id = (select auth.uid()) and role = 'owner'
  )
$$;

-- Today's date in India (the server itself runs on UTC).
create function private.today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Kolkata')::date
$$;

-- ---------------------------------------------------------------- automatic values

-- Receipt numbers run 1, 2, 3... separately for each gym.
create function private.set_receipt_no() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.gyms set last_receipt_no = last_receipt_no + 1
  where id = new.gym_id
  returning last_receipt_no into new.receipt_no;
  return new;
end $$;

create trigger payments_receipt before insert on public.payments
for each row execute function private.set_receipt_no();

-- amount_paid is always the sum of the payments for the current plan period.
create function private.set_amount_paid() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.amount_paid := coalesce((
    select sum(amount) from public.payments
    where member_id = new.id and cycle_no = new.cycle_no
  ), 0);
  return new;
end $$;

create trigger members_amount_paid before insert or update on public.members
for each row execute function private.set_amount_paid();

create function private.payment_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- touching the member makes the trigger above recalculate
  update public.members set cycle_no = cycle_no where id = new.member_id;
  return null;
end $$;

create trigger payments_refresh_member after insert on public.payments
for each row execute function private.payment_changed();

-- ---------------------------------------------------------------- row-level security

alter table public.gyms enable row level security;
alter table public.gym_staff enable row level security;
alter table public.members enable row level security;
alter table public.payments enable row level security;
alter table public.entries enable row level security;

create policy "see own gym" on public.gyms for select to authenticated
  using (id = (select private.my_gym_id()));

create policy "see own gym staff" on public.gym_staff for select to authenticated
  using (gym_id = (select private.my_gym_id()));

create policy "see own gym members" on public.members for select to authenticated
  using (gym_id = (select private.my_gym_id()));
create policy "add own gym members" on public.members for insert to authenticated
  with check (gym_id = (select private.my_gym_id()));
create policy "edit own gym members" on public.members for update to authenticated
  using (gym_id = (select private.my_gym_id()))
  with check (gym_id = (select private.my_gym_id()));
create policy "owner deletes own gym members" on public.members for delete to authenticated
  using (gym_id = (select private.my_gym_id()) and (select private.am_owner()));

create policy "see own gym payments" on public.payments for select to authenticated
  using (gym_id = (select private.my_gym_id()));
create policy "add own gym payments" on public.payments for insert to authenticated
  with check (gym_id = (select private.my_gym_id()) and created_by = (select auth.uid()));

-- Entries can be read now. Marking entry is opened up in Stage 3.
create policy "see own gym entries" on public.entries for select to authenticated
  using (gym_id = (select private.my_gym_id()));

-- ---------------------------------------------------------------- member list

-- security_invoker = the rules above also apply to this view.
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

-- ---------------------------------------------------------------- add member

-- Saves the member and the first payment together: both are saved, or neither.
create function public.add_member(
  p_full_name text, p_phone text, p_photo_path text, p_join_date date,
  p_plan public.plan_type, p_plan_start date, p_plan_end date,
  p_fee_amount integer, p_paid integer, p_method public.payment_method, p_notes text
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  g uuid := private.my_gym_id();
  m uuid;
begin
  if g is null then
    raise exception 'no gym for this login';
  end if;

  insert into public.members
    (gym_id, full_name, phone, photo_path, join_date, plan, plan_start, plan_end, fee_amount, notes)
  values
    (g, btrim(p_full_name), p_phone, p_photo_path, p_join_date, p_plan, p_plan_start, p_plan_end,
     p_fee_amount, nullif(btrim(p_notes), ''))
  returning id into m;

  if p_paid <> 0 then
    insert into public.payments (gym_id, member_id, cycle_no, amount, paid_on, method)
    values (g, m, 1, p_paid, private.today(), p_method);
  end if;

  return m;
end $$;

-- ---------------------------------------------------------------- who may touch what
-- Start from nothing, then allow only what is needed. "anon" = not signed in.

revoke all on public.gyms, public.gym_staff, public.members, public.payments,
  public.entries, public.member_list from public, anon, authenticated;

grant select on public.gyms, public.gym_staff, public.members, public.payments,
  public.entries, public.member_list to authenticated;
grant insert, update, delete on public.members to authenticated;
grant insert on public.payments to authenticated;

revoke all on schema private from public;
grant usage on schema private to authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_gym_id(), private.am_owner(), private.today() to authenticated;

revoke all on function public.add_member(text, text, text, date, public.plan_type, date, date,
  integer, integer, public.payment_method, text) from public, anon;
grant execute on function public.add_member(text, text, text, date, public.plan_type, date, date,
  integer, integer, public.payment_method, text) to authenticated;

-- ---------------------------------------------------------------- member photos

-- Private bucket. Files are stored as <gym id>/<random>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-photos', 'member-photos', false, 1048576, array['image/jpeg']);

create policy "see own gym photos" on storage.objects for select to authenticated
  using (bucket_id = 'member-photos'
    and (storage.foldername(name))[1] = (select private.my_gym_id())::text);
create policy "add own gym photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'member-photos'
    and (storage.foldername(name))[1] = (select private.my_gym_id())::text);
create policy "delete own gym photos" on storage.objects for delete to authenticated
  using (bucket_id = 'member-photos'
    and (storage.foldername(name))[1] = (select private.my_gym_id())::text);

commit;
