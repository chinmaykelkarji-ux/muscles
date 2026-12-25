# Muscles

Gym management: members, entry, fees and dues.

## First-time setup

1. Create a project at supabase.com. Choose the region **South Asia (Mumbai)**.
2. Supabase > SQL Editor: paste all of `supabase/migrations/0001_stage1.sql`, press Run.
3. Supabase > Authentication > Users > Add user > Create new user:
   email `owner@test.com`, a password you choose, Auto Confirm ticked.
4. SQL Editor: paste and run `supabase/test-data.sql` (500 pretend members).
5. SQL Editor: paste and run `supabase/check-separation.sql`. It must say PASS.
6. Copy `.env.example` to `.env.local` and fill it in.
7. Run `npm install` once, then `npm run dev`, and open http://localhost:3000

Use this Supabase project for testing only. Make a fresh one, without the test
data, for real gyms.

## Files

- `supabase/migrations` - the database, one file per stage, run in order
- `src/proxy.ts` - sends people who are not signed in to the sign-in page
- `src/app/members` - member list and add-member screen
- `src/app/sign-in` - temporary test sign-in, replaced in Stage 2
