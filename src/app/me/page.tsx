import Link from "next/link";
import { signOut } from "@/app/sign-in/actions";
import { MembershipCard, type Membership } from "@/app/membership";
import { createSupabase } from "@/lib/supabase";

// The member's own page. They can only look, nothing here can be changed.
export default async function Me() {
  const supabase = await createSupabase();
  const { data, error } = await supabase.rpc("my_memberships");
  if (error) throw error;
  const memberships = data as Membership[];

  return (
    <div className="space-y-8">
      {memberships.length === 0 && (
        <p>
          No gym has this phone number. Ask your gym to check the number they
          saved for you.
        </p>
      )}
      {memberships.map((m) => (
        <MembershipCard key={m.member_id} m={m} />
      ))}
      <div className="space-y-3 border-t border-neutral-200 pt-6">
        <form action={signOut}>
          <button className="button-plain">Sign out</button>
        </form>
        <Link href="/setup?owner=1" className="back">
          I own a gym
        </Link>
      </div>
    </div>
  );
}
