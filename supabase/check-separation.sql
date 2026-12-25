-- Proves that one gym cannot see or change another gym's data.
-- Run in Supabase > SQL Editor, after all files in migrations. It makes two pretend gyms, tries to break in,
-- then removes everything it made. Your own data is not touched.
-- Good result: one row saying PASS. Any red error means a check failed.

do $$
declare
  owner_a uuid := gen_random_uuid();
  owner_b uuid := gen_random_uuid();
  staff_a uuid := gen_random_uuid();
  newcomer uuid := gen_random_uuid();
  portal uuid := gen_random_uuid();
  gym_a uuid := gen_random_uuid();
  gym_b uuid := gen_random_uuid();
  member_a uuid;
  member_b uuid;
  token_a uuid;
  token_b uuid;
  link_a uuid;
  j jsonb;
  t text;
  n integer;
begin
  begin
    update auth.users set phone = null where phone in ('919876543210', '916000000001');
    insert into auth.users (id, email) values
      (owner_a, owner_a || '@check.invalid'),
      (owner_b, owner_b || '@check.invalid'),
      (staff_a, staff_a || '@check.invalid');
    insert into public.gyms (id, owner_id, name, slug) values
      (gym_a, owner_a, 'Check A', 'check-' || gym_a),
      (gym_b, owner_b, 'Check B', 'check-' || gym_b);
    insert into public.gym_staff (user_id, gym_id, role) values
      (owner_a, gym_a, 'owner'), (owner_b, gym_b, 'owner'), (staff_a, gym_a, 'staff');
    insert into storage.objects (bucket_id, name) values
      ('member-photos', gym_a || '/a.jpg'), ('member-photos', gym_b || '/b.jpg');

    -- ---- signed in as owner B: add a member with a payment
    perform set_config('request.jwt.claims', json_build_object('sub', owner_b, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', owner_b::text, true);
    set local role authenticated;
    member_b := public.add_member('Member B', '9876543210', null, current_date, 'monthly',
      current_date, current_date + 30, 1000, 400, 'cash', null);
    reset role;
    insert into public.entries (gym_id, member_id) values (gym_b, member_b);

    -- ---- signed in as staff of gym A
    perform set_config('request.jwt.claims', json_build_object('sub', staff_a, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', staff_a::text, true);
    set local role authenticated;

    -- the same phone number is allowed in a different gym
    member_a := public.add_member('Member A', '9876543210', null, current_date, 'monthly',
      current_date, current_date + 30, 1000, 400, 'upi', null);

    select due_amount into n from public.members where id = member_a;
    if n is distinct from 600 then raise exception 'FAIL: due should be 600, got %', n; end if;
    select receipt_no into n from public.payments where member_id = member_a;
    if n is distinct from 1 then raise exception 'FAIL: first receipt should be 1, got %', n; end if;

    -- reading: gym A must see nothing of gym B
    foreach t in array array['gym_staff', 'members', 'payments', 'entries'] loop
      execute format('select count(*) from public.%I where gym_id = %L', t, gym_b) into n;
      if n <> 0 then raise exception 'FAIL: gym A can read % of gym B', t; end if;
    end loop;
    select count(*) into n from public.gyms;
    if n <> 1 then raise exception 'FAIL: gym A sees % gyms', n; end if;
    select count(*) into n from public.member_list;
    if n <> 1 then raise exception 'FAIL: gym A member list shows % members', n; end if;
    select count(*) into n from storage.objects where bucket_id = 'member-photos';
    if n <> 1 then raise exception 'FAIL: gym A sees % photos', n; end if;

    -- changing: must affect nothing in gym B
    update public.members set full_name = 'hacked' where id = member_b;
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'FAIL: gym A can edit gym B member'; end if;
    delete from public.members where id = member_b;
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'FAIL: gym A can delete gym B member'; end if;

    -- staff cannot delete members, even in their own gym
    delete from public.members where id = member_a;
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'FAIL: staff can delete a member'; end if;

    -- amount paid cannot be typed in, it comes from payments
    begin
      update public.members set amount_paid = 1000 where id = member_a;
      raise exception 'FAIL: amount paid can be faked';
    exception when insufficient_privilege then null; end;
    begin
      update public.members set carried_due = 0 where id = member_a;
      raise exception 'FAIL: old dues can be wiped';
    exception when insufficient_privilege then null; end;

    -- each of these must be refused
    begin
      insert into public.members (gym_id, full_name, phone, join_date, plan, plan_start, plan_end, fee_amount)
      values (gym_b, 'x', '9876543211', current_date, 'monthly', current_date, current_date, 1);
      raise exception 'FAIL: gym A can add a member to gym B';
    exception when insufficient_privilege then null; end;
    begin
      update public.members set gym_id = gym_b where id = member_a;
      raise exception 'FAIL: gym A can move a member to gym B';
    exception when insufficient_privilege then null; end;
    begin
      insert into public.payments (gym_id, member_id, cycle_no, amount, paid_on, method)
      values (gym_b, member_b, 1, 1, current_date, 'cash');
      raise exception 'FAIL: gym A can add a payment to gym B';
    exception when insufficient_privilege then null; end;
    begin
      insert into public.payments (gym_id, member_id, cycle_no, amount, paid_on, method)
      values (gym_a, member_b, 1, 1, current_date, 'cash');
      raise exception 'FAIL: gym A can attach a payment to gym B member';
    exception when foreign_key_violation then null; end;
    begin
      update public.gym_staff set role = 'owner' where user_id = staff_a;
      raise exception 'FAIL: staff can make themselves owner';
    exception when insufficient_privilege then null; end;
    begin
      insert into storage.objects (bucket_id, name) values ('member-photos', gym_b || '/x.jpg');
      raise exception 'FAIL: gym A can upload a photo to gym B';
    exception when insufficient_privilege then null; end;

    -- ---- entry, fees and renewals (still staff of gym A)
    reset role;
    select qr_token into token_a from public.members where id = member_a;
    select qr_token into token_b from public.members where id = member_b;
    set local role authenticated;
    if public.mark_entry(token_b, 'door', null) ->> 'result' <> 'unknown' then
      raise exception 'FAIL: gym A can scan a gym B card'; end if;
    j := public.mark_entry(token_a, 'door', null);
    if j ->> 'result' <> 'ok' or (j ->> 'shared')::boolean then
      raise exception 'FAIL: normal entry not marked: %', j; end if;
    if public.mark_entry(token_a, 'door', null) ->> 'result' <> 'already' then
      raise exception 'FAIL: same phone made a second entry'; end if;
    j := public.mark_entry(token_a, 'second phone', null);
    if j ->> 'result' <> 'ok' or not (j ->> 'shared')::boolean then
      raise exception 'FAIL: no card shared warning: %', j; end if;
    select count(*) into n from public.entry_list;
    if n <> 2 then raise exception 'FAIL: gym A entry log shows % entries', n; end if;

    begin
      perform public.take_payment(member_b, 1, 'cash', current_date);
      raise exception 'FAIL: gym A can take fees for gym B member';
    exception when insufficient_privilege then null; end;
    begin
      perform public.renew_member(member_b, 1, 'monthly', current_date, current_date, 1, 0, null);
      raise exception 'FAIL: gym A can renew gym B member';
    exception when insufficient_privilege then null; end;
    begin
      perform public.take_payment(member_a, 601, 'cash', current_date);
      raise exception 'FAIL: more than the dues can be paid';
    exception when check_violation then null; end;

    begin
      perform public.change_member_link(member_b);
      raise exception 'FAIL: gym A can change a gym B link';
    exception when insufficient_privilege then null; end;
    begin
      update public.members set link_token = gen_random_uuid() where id = member_a;
      raise exception 'FAIL: a link can be typed in by hand';
    exception when insufficient_privilege then null; end;
    select link_token into link_a from public.members where id = member_a;
    perform public.change_member_link(member_a);
    select count(*) into n from public.member_page(link_a);
    if n <> 0 then raise exception 'FAIL: the old link still works'; end if;

    perform public.take_payment(member_a, 100, 'cash', current_date - 1);
    -- 500 is still unpaid, so after renewing for 1000 with 300 paid: 1200 due
    perform public.renew_member(member_a, 1, 'monthly', current_date, current_date + 30, 1000, 300, 'upi');
    select due_amount into n from public.members where id = member_a;
    if n <> 1200 then raise exception 'FAIL: due after renewal should be 1200, got %', n; end if;
    begin
      perform public.renew_member(member_a, 1, 'monthly', current_date, current_date + 30, 1000, 0, null);
      raise exception 'FAIL: a double tap renews twice';
    exception when raise_exception then
      if sqlerrm like 'FAIL%' then raise; end if;
    end;
    select month into n from public.fee_totals();
    if n <> 0 then raise exception 'FAIL: staff can see fee totals'; end if;

    -- expired: refused without a reason, allowed with one
    update public.members set plan_start = current_date - 60, plan_end = current_date - 30 where id = member_a;
    reset role;
    update public.entries set entered_at = now() - interval '1 hour' where gym_id = gym_a;
    set local role authenticated;
    if public.mark_entry(token_a, 'door', '  ') ->> 'result' <> 'expired' then
      raise exception 'FAIL: expired member let in'; end if;
    if public.mark_entry(token_a, 'door', 'will pay today') ->> 'result' <> 'ok' then
      raise exception 'FAIL: override did not work'; end if;

    -- ---- not signed in at all
    reset role;
    set local role anon;
    perform public.request_join('check-' || gym_a, 'Visitor', '6000000009', 'monthly');
    perform public.request_join('check-' || gym_b, 'Visitor', '6000000009', 'monthly');
    select count(*) into n from public.public_gym('check-' || gym_a);
    if n <> 1 then raise exception 'FAIL: public page not working'; end if;
    -- private links: one member each, and the QR card's code must not open it
    reset role;
    select link_token into link_a from public.members where id = member_a;
    set local role anon;
    select count(*) into n from public.member_page(link_a);
    if n <> 1 then raise exception 'FAIL: private link shows % members', n; end if;
    select count(*) into n from public.member_page(token_a);
    if n <> 0 then raise exception 'FAIL: the QR code opens the private page'; end if;
    select count(*) into n from public.member_page(null);
    if n <> 0 then raise exception 'FAIL: an empty link shows a member'; end if;
    begin
      perform public.change_member_link(member_a);
      raise exception 'FAIL: links can be changed without signing in';
    exception when insufficient_privilege then null; end;
    begin
      perform public.dashboard();
      raise exception 'FAIL: dashboard works without signing in';
    exception when insufficient_privilege then null; end;
    begin
      perform public.my_memberships();
      raise exception 'FAIL: member portal works without signing in';
    exception when insufficient_privilege then null; end;
    foreach t in array array['gyms', 'gym_staff', 'members', 'payments', 'entries', 'member_list',
      'staff_invites', 'my_gym', 'join_requests', 'entry_list'] loop
      begin
        execute format('select count(*) from public.%I', t) into n;
        raise exception 'FAIL: % can be read without signing in', t;
      exception when insufficient_privilege then null; end;
    end loop;
    reset role;

    -- ---- owner of gym A: staff numbers and gym details
    perform set_config('request.jwt.claims', json_build_object('sub', owner_a, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', owner_a::text, true);
    set local role authenticated;
    insert into public.staff_invites (gym_id, phone, full_name) values (gym_a, '6000000001', 'New Staff');
    begin
      insert into public.staff_invites (gym_id, phone, full_name) values (gym_b, '6000000002', 'x');
      raise exception 'FAIL: owner A can add staff to gym B';
    exception when insufficient_privilege then null; end;
    select count(*) into n from public.join_requests;
    if n <> 1 then raise exception 'FAIL: owner A sees % join requests', n; end if;
    select active_members + dues_members into n from public.dashboard();
    if n <> 1 then raise exception 'FAIL: dashboard counts wrong, got %', n; end if;
    update public.gyms set address = 'x';
    get diagnostics n = row_count;
    if n <> 1 then raise exception 'FAIL: owner A changed % gyms', n; end if;
    begin
      update public.gyms set owner_id = staff_a;
      raise exception 'FAIL: a gym can be handed to another login';
    exception when insufficient_privilege then null; end;
    delete from public.gym_staff where gym_id = gym_b or role = 'owner';
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'FAIL: owner A can remove gym B staff or an owner'; end if;
    update public.members set paused = true where id = member_a;
    if (select paused_on from public.members where id = member_a) is null then
      raise exception 'FAIL: pause date not saved';
    end if;
    reset role;

    -- ---- staff of gym A must not manage staff, gym details or the logo
    perform set_config('request.jwt.claims', json_build_object('sub', staff_a, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', staff_a::text, true);
    set local role authenticated;
    update public.gyms set address = 'hacked';
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'FAIL: staff can edit the gym'; end if;
    select count(*) into n from public.staff_invites;
    if n <> 0 then raise exception 'FAIL: staff can see invites'; end if;
    select count(*) into n from public.join_requests;
    if n <> 0 then raise exception 'FAIL: staff can see join requests'; end if;
    begin
      insert into public.staff_invites (gym_id, phone, full_name) values (gym_a, '6000000003', 'x');
      raise exception 'FAIL: staff can add staff';
    exception when insufficient_privilege then null; end;
    begin
      insert into storage.objects (bucket_id, name) values ('gym-logos', gym_a || '/x.jpg');
      raise exception 'FAIL: staff can change the logo';
    exception when insufficient_privilege then null; end;
    reset role;

    -- ---- a new person: sees nothing, and joins only where their number was added
    insert into auth.users (id, email) values (newcomer, newcomer || '@check.invalid');
    perform set_config('request.jwt.claims', json_build_object('sub', newcomer, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', newcomer::text, true);
    set local role authenticated;
    select count(*) into n from public.members;
    if n <> 0 then raise exception 'FAIL: a login without a gym can see members'; end if;
    begin
      perform public.create_gym('X', null, '6000000001', null);
      raise exception 'FAIL: gym created without a verified phone';
    exception when insufficient_privilege then null; end;
    reset role;
    update auth.users set phone = '916000000001' where id = newcomer;
    set local role authenticated;
    begin
      perform public.join_gym(gym_a);
      raise exception 'FAIL: joined with an unverified phone';
    exception when insufficient_privilege then null; end;
    reset role;
    update auth.users set phone_confirmed_at = now() where id = newcomer;
    set local role authenticated;
    begin
      perform public.join_gym(gym_b);
      raise exception 'FAIL: joined a gym that did not add this number';
    exception when insufficient_privilege then null; end;
    perform public.join_gym(gym_a);
    select count(*) into n from public.my_gym where id = gym_a and role = 'staff';
    if n <> 1 then raise exception 'FAIL: invited staff could not join'; end if;
    begin
      perform public.create_gym('Second gym', null, '6000000001', null);
      raise exception 'FAIL: one login has two gyms';
    exception when unique_violation then null; end;
    reset role;

    -- ---- member portal: Member B's number is 98765 43210 at both gyms
    reset role;
    insert into auth.users (id, email, phone) values (portal, portal || '@check.invalid', '919876543210');
    perform set_config('request.jwt.claims', json_build_object('sub', portal, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', portal::text, true);
    set local role authenticated;
    select count(*) into n from public.my_memberships();
    if n <> 0 then raise exception 'FAIL: portal opens with an unverified phone'; end if;
    reset role;
    update auth.users set phone_confirmed_at = now() where id = portal;
    set local role authenticated;
    select count(*) into n from public.my_memberships();
    if n <> 2 then raise exception 'FAIL: portal shows % memberships', n; end if;
    select count(*) into n from public.members;
    if n <> 0 then raise exception 'FAIL: a member can read the members table'; end if;
    update public.members set notes = 'x';
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'FAIL: a member can edit'; end if;
    reset role;

    -- ---- owner removes that person: they lose access at once
    perform set_config('request.jwt.claims', json_build_object('sub', owner_a, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', owner_a::text, true);
    set local role authenticated;
    delete from public.gym_staff where user_id = newcomer;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', newcomer, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', newcomer::text, true);
    set local role authenticated;
    select count(*) into n from public.members;
    if n <> 0 then raise exception 'FAIL: removed staff can still see members'; end if;
    reset role;

    -- ---- owner deletes own member: the payment must stay in the totals
    perform set_config('request.jwt.claims', json_build_object('sub', owner_a, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', owner_a::text, true);
    set local role authenticated;
    delete from public.members where id = member_a;
    get diagnostics n = row_count;
    if n <> 1 then raise exception 'FAIL: owner cannot delete own member'; end if;
    select sum(amount) into n from public.payments;
    if n is distinct from 800 then raise exception 'FAIL: payment lost when member deleted'; end if;
    reset role;

    -- all good: undo everything made above
    raise exception using errcode = 'P0999', message = 'undo';
  exception when sqlstate 'P0999' then null;
  end;
end $$;

select 'PASS - each gym can only see and change its own data' as result;
