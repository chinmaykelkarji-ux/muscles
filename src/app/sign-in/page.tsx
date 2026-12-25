import { redirect } from "next/navigation";
import { createSupabase } from "@/lib/supabase";

// TEMPORARY: Stage 2 replaces this page with phone + OTP.
// The test login only works on your own computer, never on the live site.
const testing = process.env.NODE_ENV === "development";

async function openTestGym() {
  "use server";
  if (process.env.NODE_ENV !== "development") return;
  const supabase = await createSupabase();
  const { error } = await supabase.auth.signInWithPassword({
    email: process.env.TEST_OWNER_EMAIL ?? "",
    password: process.env.TEST_OWNER_PASSWORD ?? "",
  });
  redirect(error ? "/sign-in?failed=1" : "/members");
}

export default async function SignIn({
  searchParams,
}: {
  searchParams: Promise<{ failed?: string }>;
}) {
  const { failed } = await searchParams;
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold">Muscles</h1>
      {testing ? (
        <form action={openTestGym} className="space-y-5">
          <p>Phone and OTP sign-in comes in Stage 2.</p>
          {failed && (
            <p role="alert" className="font-semibold text-red-700">
              Could not sign in. Check TEST_OWNER_EMAIL and TEST_OWNER_PASSWORD
              in .env.local, and that this user exists in Supabase.
            </p>
          )}
          <button className="button">Open test gym</button>
        </form>
      ) : (
        <p>Sign-in is not ready yet.</p>
      )}
    </div>
  );
}
