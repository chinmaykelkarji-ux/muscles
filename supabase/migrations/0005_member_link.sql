-- Muscles: a private link for every member, so they can see their own page
-- without an OTP. Run once in Supabase > SQL Editor, after 0004.
begin;

-- Separate from the QR card: a photo of the card must not open this page.
alter table public.members add column link_token uuid not null unique default gen_random_uuid();

-- Anyone with the link can look at this one member's plan, dues and entries.
-- No phone number, notes or QR code. Nothing can be changed here.
create function public.member_page(p_token uuid) returns table (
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
  where m.link_token = p_token
$$;

-- Makes a new link. The old one stops working at once.
create function public.change_member_link(p_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.members set link_token = gen_random_uuid()
  where id = p_member and gym_id = private.my_gym_id();
  if not found then
    raise exception 'no such member' using errcode = '42501';
  end if;
end $$;

revoke all on function public.member_page(uuid), public.change_member_link(uuid)
  from public, anon, authenticated;
grant execute on function public.member_page(uuid) to anon, authenticated;
grant execute on function public.change_member_link(uuid) to authenticated;

commit;
