-- Muscles, Stage 2: phone sign-in, gym setup, staff accounts, pausing members.
-- Run once in Supabase > SQL Editor, after 0001_stage1.sql.

begin;

-- ---------------------------------------------------------------- tables

alter table public.gyms
  add check (length(address) <= 300),
  add check (phone ~ '^[6-9][0-9]{9}$'),
  add check (length(opening_hours) <= 300);

alter table public.gym_staff add column phone text;

-- The owner adds a phone number here. When that person signs in
-- with their own OTP and accepts, they move into gym_staff.
create table public.staff_invites (
  gym_id uuid not null references public.gyms (id) on delete cascade,
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  full_name text not null check (length(btrim(full_name)) between 1 and 100),
  created_at timestamptz not null default now(),
  primary key (gym_id, phone)
);
create index staff_invites_phone on public.staff_invites (phone);

-- Remember the day a member was paused.
alter table public.members add column paused_on date;

create function private.set_paused_on() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not new.paused then
    new.paused_on := null;
  elsif tg_op = 'INSERT' or not old.paused then
    new.paused_on := private.today();
  else
    new.paused_on := old.paused_on;
  end if;
  return new;
end $$;

create trigger members_paused_on before insert or update on public.members
for each row execute function private.set_paused_on();

-- ---------------------------------------------------------------- my gym, my role

create view public.my_gym with (security_invoker = true) as
select g.id, g.name, g.slug, g.address, g.phone, g.logo_path, g.opening_hours, s.role
from public.gym_staff s
join public.gyms g on g.id = s.gym_id
where s.user_id = (select auth.uid());

-- ---------------------------------------------------------------- creating and joining a gym

-- The signed-in person's own number, only if they proved it with an OTP.
create function private.my_phone() returns text
language sql stable security definer set search_path = '' as $$
  select right(phone, 10) from auth.users
  where id = (select auth.uid())
    and phone_confirmed_at is not null
    and phone ~ '^91[6-9][0-9]{9}$'
$$;

create function public.create_gym(
  p_name text, p_address text, p_phone text, p_opening_hours text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  my_number text := private.my_phone();
  base text;
  new_slug text;
  g uuid;
begin
  if my_number is null then
    raise exception 'phone not verified' using errcode = '42501';
  end if;

  -- "Iron House Gym" -> iron-house-gym. A name with no English letters -> gym
  base := btrim(left(regexp_replace(lower(p_name), '[^a-z0-9]+', '-', 'g'), 50), '-');
  if base = '' then base := 'gym'; end if;
  new_slug := base;
  while exists (select 1 from public.gyms where slug = new_slug) loop
    new_slug := base || '-' || substr(md5(random()::text), 1, 5);
  end loop;

  insert into public.gyms (owner_id, name, slug, address, phone, opening_hours)
  values (auth.uid(), btrim(p_name), new_slug, p_address, p_phone, p_opening_hours)
  returning id into g;
  -- fails if this person already works at a gym: one login = one gym
  insert into public.gym_staff (user_id, gym_id, role, phone)
  values (auth.uid(), g, 'owner', my_number);
  return g;
end $$;

-- Gyms that have added my number as staff.
create function public.my_invites() returns table (gym_id uuid, gym_name text)
language sql stable security definer set search_path = '' as $$
  select g.id, g.name
  from public.staff_invites i join public.gyms g on g.id = i.gym_id
  where i.phone = private.my_phone()
  order by i.created_at
$$;

create function public.join_gym(p_gym_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  my_number text := private.my_phone();
  my_name text;
begin
  delete from public.staff_invites
  where gym_id = p_gym_id and phone = my_number
  returning full_name into my_name;
  if my_name is null then
    raise exception 'no invite' using errcode = '42501';
  end if;
  insert into public.gym_staff (user_id, gym_id, role, full_name, phone)
  values (auth.uid(), p_gym_id, 'staff', my_name, my_number);
end $$;

-- ---------------------------------------------------------------- row-level security

alter table public.staff_invites enable row level security;

create policy "owner edits own gym" on public.gyms for update to authenticated
  using (id = (select private.my_gym_id()) and (select private.am_owner()))
  with check (id = (select private.my_gym_id()) and (select private.am_owner()));

create policy "owner removes own staff" on public.gym_staff for delete to authenticated
  using (gym_id = (select private.my_gym_id()) and (select private.am_owner()) and role = 'staff');

create policy "owner sees own invites" on public.staff_invites for select to authenticated
  using (gym_id = (select private.my_gym_id()) and (select private.am_owner()));
create policy "owner adds own invites" on public.staff_invites for insert to authenticated
  with check (gym_id = (select private.my_gym_id()) and (select private.am_owner()));
create policy "owner removes own invites" on public.staff_invites for delete to authenticated
  using (gym_id = (select private.my_gym_id()) and (select private.am_owner()));

-- ---------------------------------------------------------------- who may touch what

revoke all on public.staff_invites, public.my_gym from public, anon, authenticated;
grant select, insert, delete on public.staff_invites to authenticated;
grant select on public.my_gym to authenticated;
grant update (name, address, phone, logo_path, opening_hours) on public.gyms to authenticated;
grant delete on public.gym_staff to authenticated;

revoke all on function private.my_phone(), private.set_paused_on() from public, anon, authenticated;
revoke all on function public.create_gym(text, text, text, text), public.my_invites(),
  public.join_gym(uuid) from public, anon;
grant execute on function public.create_gym(text, text, text, text), public.my_invites(),
  public.join_gym(uuid) to authenticated;

-- ---------------------------------------------------------------- gym logos

-- Anyone may view a logo (it goes on the public gym page). Only the owner may change it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gym-logos', 'gym-logos', true, 1048576, array['image/jpeg']);

create policy "owner sees own logo files" on storage.objects for select to authenticated
  using (bucket_id = 'gym-logos' and (select private.am_owner())
    and (storage.foldername(name))[1] = (select private.my_gym_id())::text);
create policy "owner adds own logo" on storage.objects for insert to authenticated
  with check (bucket_id = 'gym-logos' and (select private.am_owner())
    and (storage.foldername(name))[1] = (select private.my_gym_id())::text);
create policy "owner deletes own logo" on storage.objects for delete to authenticated
  using (bucket_id = 'gym-logos' and (select private.am_owner())
    and (storage.foldername(name))[1] = (select private.my_gym_id())::text);

commit;
