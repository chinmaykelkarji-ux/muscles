import { redirect } from "next/navigation";
import { findGym } from "@/lib/gym";
import { createSupabase } from "@/lib/supabase";
import { GymForm } from "@/app/(app)/gym/gym-form";
import { signOut } from "@/app/sign-in/actions";
import { JoinButton } from "./join-button";

export default async function Setup({
  searchParams,
}: {
  searchParams: Promise<{ owner?: string }>;
}) {
  const { owner } = await searchParams;
  const supabase = await createSupabase();
  const [gym, invites, memberships] = await Promise.all([
    findGym(supabase),
    supabase.rpc("my_invites"),
    supabase.rpc("my_memberships"),
  ]);
  if (gym) redirect("/");
  if (invites.error) throw invites.error;
  if (memberships.error) throw memberships.error;
  const gyms = invites.data as { gym_id: string; gym_name: string }[];

  // Gym members go to their own page, unless they said they own a gym.
  if (gyms.length === 0 && memberships.data.length > 0 && !owner) redirect("/me");

  return (
    <div className="space-y-6">
      {gyms.length > 0 && (
        <section className="space-y-4 border-b border-neutral-200 pb-6">
          <h1 className="text-3xl font-bold">Join as staff</h1>
          {gyms.map((g) => (
            <JoinButton key={g.gym_id} gymId={g.gym_id} name={g.gym_name} />
          ))}
        </section>
      )}
      <h2 className="text-3xl font-bold">Create your gym</h2>
      {gyms.length === 0 && (
        <p>
          For gym owners only. Members and staff: your gym has not saved this
          phone number. Ask them to add it, then open this page again.
        </p>
      )}
      <GymForm />
      <form action={signOut} className="border-t border-neutral-200 pt-6">
        <button className="button-plain">Sign out</button>
      </form>
    </div>
  );
}
