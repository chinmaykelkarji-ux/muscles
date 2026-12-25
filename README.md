# Muscles

Gym management: members, entry, fees and dues.

## First-time setup

1. Create a project at supabase.com. Choose the region **South Asia (Mumbai)**.
2. SQL Editor: paste and run each file in `supabase/migrations`, one at a time,
   in order: `0001`, `0002`, `0003`, `0004`, `0005`.
3. SQL Editor: paste and run `supabase/check-separation.sql`. It must say PASS.
4. Authentication > Sign In / Providers > Phone: turn it on.
   - SMS provider: Twilio, with the word `placeholder` in each Twilio box.
   - Test Phone Numbers and OTPs:
     `919999900001=123456,919999900002=123456`
   - Test OTPs Valid Until: any date next month. Save.
5. Copy `.env.example` to `.env.local` and fill in the two values
   (press Connect at the top of Supabase to find them).
6. Run `npm install` once, then `npm run dev`, and open http://localhost:3000
7. Sign in with 99999 00001, OTP 123456, and create your gym.
8. Optional: SQL Editor, run `supabase/test-data.sql` for 500 pretend members.

## Put it online (Vercel)

1. vercel.com > Add New > Project > import this repository.
2. Under Environment Variables add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`
   with the same values as in `.env.local`.
3. Press Deploy. The camera scan needs the https address Vercel gives you.

## Before real gyms use it

- Use a fresh Supabase project, without the test data.
- Remove the test phone numbers. Anyone who knows them can sign in.
- Put in real SMS provider details, so real OTPs are sent.

## Files

- `supabase/migrations` - the database, one file per stage, run in order
- `src/proxy.ts` - sends people who are not signed in to the sign-in page
- `src/app/sign-in` - phone and OTP
- `src/app/setup` - create a gym, or join one as staff
- `src/app/(app)` - owner and staff screens: dashboard, entry scan, members, fees, gym
- `src/app/m/[token]` - a member's page, opened with their private link, look only
- `src/app/me` - the same page after signing in with OTP
- `src/app/g/[slug]` - public gym page with the Join now form

## Packages

- `next`, `react`, `react-dom`, `tailwindcss`, `typescript` - the app itself
- `@supabase/supabase-js`, `@supabase/ssr` - database and sign-in
- `qrcode-generator` - draws the QR code on the member card
- `jsqr` - reads QR codes from the camera (iPhones have no built-in way)
