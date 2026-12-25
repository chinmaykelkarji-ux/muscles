-- TEST DATA ONLY. Never run this on the live database.
-- Adds 500 pretend members to the gym owned by the test number 99999 00001.
-- First sign in to the app with that number and create the gym.

do $$
declare
  owner uuid;
  g uuid;
  today date := private.today();
begin
  select s.user_id, s.gym_id into owner, g
  from public.gym_staff s join auth.users u on u.id = s.user_id
  where u.phone = '919999900001' and s.role = 'owner';
  if g is null then
    raise exception 'No gym found. Sign in to the app with 99999 00001 and create a gym first.';
  end if;

  insert into public.members
    (gym_id, full_name, phone, join_date, plan, plan_start, plan_end, fee_amount, paused)
  select
    g,
    (array['Aarav','Priya','Rohit','Sneha','Vikram','Anjali','Karan','Pooja','Arjun','Neha',
           'Imran','Simran','Manish','Kavita','Deepak','Fatima','Suresh','Ritu','Nikhil','Meena'])[1 + n % 20]
      || ' ' ||
    (array['Sharma','Verma','Singh','Khan','Patel','Gupta','Yadav','Reddy','Nair','Das',
           'Joshi','Mehta','Chauhan','Iyer','Kaur','Mishra','Pawar','Roy','Saxena','Thakur',
           'Bose','Jain','Malik','Rao','Shetty'])[1 + (n / 20) % 25],
    (9000000000 + n)::text,
    today - (n % 400),
    'monthly',
    today - (n % 40),
    ((today - (n % 40)) + interval '1 month')::date - 1,
    1000,
    n % 25 = 0
  from generate_series(0, 499) n;

  -- two out of three have paid in full, some have paid half, the rest nothing
  insert into public.payments (gym_id, member_id, cycle_no, amount, paid_on, method, created_by)
  select gym_id, id, 1,
         case when right(phone, 3)::int % 3 = 0 then 500 else 1000 end,
         plan_start,
         case when right(phone, 1)::int % 2 = 0 then 'cash' else 'upi' end::public.payment_method,
         owner
  from public.members
  where gym_id = g and phone between '9000000000' and '9000000499' and right(phone, 3)::int % 6 <> 0;
end $$;

select g.name as gym, count(*) as members
from public.gyms g join public.members m on m.gym_id = g.id
group by g.id, g.name;
